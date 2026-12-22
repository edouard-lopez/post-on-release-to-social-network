import type { Delivery } from './delivery.ts';

const escapeHtml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const outcome = ({ status, url, error }: Delivery): string => {
  if (error) return `${status}, ${escapeHtml(error.replace(/\s+/g, ' '))}`;
  return url ? `${status}, [see the post](${url})` : status;
};

const renderDelivery = (delivery: Delivery): string => {
  const text = delivery.text && `<pre>${escapeHtml(delivery.text)}</pre>\n`;
  return `**${delivery.network}**: ${outcome(delivery)}\n${text}`;
};

export const renderJobSummary = (deliveries: Delivery[]): string =>
  ['## Social network posts\n', ...deliveries.map(renderDelivery)].join('\n');
