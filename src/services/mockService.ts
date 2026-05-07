import { LogLayer, omnilog } from '../omnilog/core';

class DataService {
  async fetchData(id: string) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 800));
    
    if (id === 'error') {
      throw new Error("Database connection timeout in Persistence layer");
    }
    
    return { id, data: "Omnilog rocks!", timestamp: Date.now() };
  }

  calculateBusinessRules(input: number) {
    return input * 1.5;
  }
}

// Export the wrapped service to demonstrate automatic domain/app layer logging via Proxy
export const mockService = omnilog.wrap(new DataService(), LogLayer.DOMAIN, 'DataService');
