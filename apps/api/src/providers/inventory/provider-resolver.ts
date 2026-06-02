import { createLocalInventoryProvider } from './local-provider';

export const resolveInventoryProvider = () => {
  // Future seam: swap this local provider for HTTP/gRPC calls to the Go inventory service.
  return createLocalInventoryProvider();
};
