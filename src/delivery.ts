import type { Network } from './config.ts';

export interface Delivery {
  network: Network;
  text: string;
  url: string;
  error: string;
  status: 'posted' | 'failed' | 'dry run';
}
