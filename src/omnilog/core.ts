import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

export enum LogLayer {
  PRESENTATION = 'presentation',
  WEB_API = 'web-api',
  APPLICATION = 'application',
  DOMAIN = 'domain',
  PERSISTENCE = 'persistence',
  INFRA = 'infra',
  SECURITY = 'security',
  OBSERVABILITY = 'observability',
  UNKNOWN = 'unknown'
}

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error'
}

export interface LogEntry {
  projectId: string;
  layer: LogLayer;
  level: LogLevel;
  message: string;
  metadata?: any;
  source?: string;
  timestamp: any;
}

class Omnilog {
  private projectId: string = 'default';
  private initialized: boolean = false;

  init(projectId: string) {
    this.projectId = projectId;
    this.initialized = true;
    this.setupInterceptors();
    this.log(LogLayer.OBSERVABILITY, LogLevel.INFO, 'Omnilog initialized', { projectId });
  }

  async log(layer: LogLayer, level: LogLevel, message: string, metadata: any = {}, source?: string) {
    if (!this.initialized) return;

    try {
      await addDoc(collection(db, 'logs'), {
        projectId: this.projectId,
        layer,
        level,
        message,
        metadata: JSON.parse(JSON.stringify(metadata)), // Ensure plain object
        source: source || 'omnilog-internal',
        timestamp: serverTimestamp()
      });
    } catch (err) {
      // Don't use console.log here as it might be intercepted and cause recursion
      process.stdout.write(`Omnilog Error: ${err}\n`);
    }
  }

  private setupInterceptors() {
    this.interceptConsole();
    this.interceptFetch();
  }

  private interceptConsole() {
    const originalLog = console.log;
    const originalError = console.error;
    const originalWarn = console.warn;

    console.log = (...args: any[]) => {
      this.log(LogLayer.PRESENTATION, LogLevel.INFO, args.map(String).join(' '));
      originalLog.apply(console, args);
    };

    console.error = (...args: any[]) => {
      this.log(LogLayer.PRESENTATION, LogLevel.ERROR, args.map(String).join(' '));
      originalError.apply(console, args);
    };

    console.warn = (...args: any[]) => {
      this.log(LogLayer.PRESENTATION, LogLevel.WARN, args.map(String).join(' '));
      originalWarn.apply(console, args);
    };
  }

  private interceptFetch() {
    if (typeof window === 'undefined') return;

    const originalFetch = window.fetch;
    
    // Check if fetch is overwritable, if not use defineProperty
    const descriptor = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (descriptor && !descriptor.writable && !descriptor.configurable) {
      console.warn('Omnilog: window.fetch is not configurable. Interception may be limited.');
      return;
    }

    try {
      const patchedFetch = async (...args: any[]) => {
        // Avoid intercepting Omnilog's own logs (recursion)
        const url = typeof args[0] === 'string' ? args[0] : args[0]?.url;
        const isOmnilogRequest = url?.includes('firestore.googleapis.com');

        if (isOmnilogRequest) {
          return originalFetch.apply(window, args);
        }

        const method = args[1]?.method || 'GET';
        this.log(LogLayer.WEB_API, LogLevel.INFO, `Fetch ${method} ${url}`, { params: args[1] });
        
        try {
          const response = await originalFetch.apply(window, args);
          this.log(LogLayer.WEB_API, LogLevel.INFO, `Fetch Response ${response.status} ${url}`, { status: response.status });
          return response;
        } catch (err: any) {
          this.log(LogLayer.WEB_API, LogLevel.ERROR, `Fetch Failed ${url}`, { error: err.message });
          throw err;
        }
      };

      Object.defineProperty(window, 'fetch', {
        value: patchedFetch,
        configurable: true,
        writable: true
      });
    } catch (e) {
      // Fallback to direct assignment if defineProperty fails
      window.fetch = async (...args: any[]) => {
          return originalFetch.apply(window, args);
      };
    }
  }

  // Middleware for Express
  getExpressMiddleware() {
    return (req: any, res: any, next: any) => {
      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        this.log(LogLayer.WEB_API, LogLevel.INFO, `${req.method} ${req.url} - ${res.statusCode}`, {
          method: req.method,
          url: req.url,
          status: res.statusCode,
          duration: `${duration}ms`
        });
      });
      next();
    };
  }

  // Proxy wrapper for services/repositories
  wrap<T extends object>(target: T, layer: LogLayer = LogLayer.APPLICATION, sourceName?: string): T {
    const omnilog = this;
    return new Proxy(target, {
      get(target: any, prop: string | symbol) {
        const value = target[prop];
        if (typeof value === 'function') {
          return (...args: any[]) => {
            const methodName = String(prop);
            omnilog.log(layer, LogLevel.INFO, `Calling ${sourceName || 'object'}.${methodName}`, { args });
            try {
              const result = value.apply(target, args);
              if (result instanceof Promise) {
                return result.then(res => {
                  omnilog.log(layer, LogLevel.INFO, `Resolved ${sourceName || 'object'}.${methodName}`, { result: res });
                  return res;
                }).catch(err => {
                  omnilog.log(layer, LogLevel.ERROR, `Rejected ${sourceName || 'object'}.${methodName}`, { error: err.message });
                  throw err;
                });
              }
              omnilog.log(layer, LogLevel.INFO, `Returned ${sourceName || 'object'}.${methodName}`, { result });
              return result;
            } catch (err: any) {
              omnilog.log(layer, LogLevel.ERROR, `Error in ${sourceName || 'object'}.${methodName}`, { error: err.message });
              throw err;
            }
          };
        }
        return value;
      }
    });
  }
}

export const omnilog = new Omnilog();
