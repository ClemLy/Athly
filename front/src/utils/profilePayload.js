// Corps envoyé à PUT /users/me depuis le formulaire du profil. Une valeur
// effacée part à null, pour que le serveur l'efface aussi. Les données physiques
// inchangées ne partent pas : elles demanderaient un accord sans raison.
const decimal = (value) => parseFloat(String(value).replace(',', '.'));
const entier = (value) => parseInt(value, 10);

export function buildProfilePayload(formData, previous) {
  const payload = { pseudo: formData.pseudo.trim() };

  if (formData.sexe && formData.sexe !== previous?.sexe) payload.sexe = formData.sexe;
  if (formData.niveauSportif) payload.niveauSportif = formData.niveauSportif;
  // L'API attend les objectifs en minuscules.
  if (formData.objectif) payload.objectif = formData.objectif.toLowerCase();

  const nombres = { poids: decimal, poidsCible: decimal, taille: entier, rythme: entier };
  for (const [key, parse] of Object.entries(nombres)) {
    const avant = previous?.[key] ?? null;
    const valeur = formData[key] ? parse(formData[key]) : null;
    if (valeur !== avant) payload[key] = valeur;
  }
  return payload;
}
