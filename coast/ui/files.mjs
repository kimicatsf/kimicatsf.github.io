// Save only in response to the driver's explicit download action.
// Keep the URL alive long enough for a browser that queues the transfer.
export function download(blob, filename) {
  const link = document.createElement('a');
  link.download = filename;
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
