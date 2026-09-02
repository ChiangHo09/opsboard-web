import { InjectionToken } from '@angular/core';

export const environment = {
  production: false,
  apiUrl: '/api'
};

export type Environment = typeof environment;

export const ENVIRONMENT = new InjectionToken<Environment>('ENVIRONMENT', {
  factory: () => environment
});
