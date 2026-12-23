/** Enregistre `data` dans un fichier JSON téléchargé par le navigateur. */
export function saveJsonFile(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari lit le fichier après le clic : l'adresse reste valable un moment.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
