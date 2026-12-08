// The prompt pasted into an image AI together with the composite picture.
//
// Rules behind the wording (see README, "Using an image AI"):
// - ask for an EDIT of the attached image, never a new picture "inspired by" it;
// - say what may change (very little) and list what must stay;
// - the image is the design spec: name only the parts that are present, with no
//   hex codes and no "no belt"-style entries that could make the model add one.
import {SLOTS} from "./look.js";

const TEMPLATES = {
    en: ({parts, name}) => `Edit the attached image. It is a finished sticker design: a real photo of a head placed on an illustrated elf body. It is the exact design to keep, not inspiration for a new one. Work from this image only and ignore any earlier images in this chat.

CHANGE ONLY the join between the photo and the drawing:
- remove leftover photo background around the head and hair, leaving white;
- blend the neck into the collar and rest the hat naturally on the hair, with a soft contact shadow.

KEEP EXACTLY as in the attached image:
- Face: the same features, expression, skin tone, age, glasses and facial hair. It stays a photograph, with no drawing, smoothing or beautifying.
- Hair: the same color, length and shape.
- Body: the same flat cartoon style, dark outlines and colors. All of these stay: ${parts}.${name ? `\n- Lettering on the jersey: "${name}".` : ""}
- Layout: the same pose, oversized head, proportions, framing, white sticker border, dashed cutting line and scissors.

OUTPUT: one image of this one character, same portrait shape, plain white background. Add no new objects, text or watermark.`,

    fr: ({parts, name}) => `Retouche l'image jointe. C'est un autocollant déjà composé : la photo réelle d'une tête posée sur un corps de lutin illustré. C'est le dessin exact à conserver, pas une source d'inspiration. Travaille uniquement à partir de cette image et ignore les images précédentes de cette conversation.

MODIFIE UNIQUEMENT la jonction entre la photo et le dessin :
- retire le reste d'arrière-plan photo autour de la tête et des cheveux, en laissant du blanc ;
- fonds le cou dans le col et pose naturellement le bonnet sur les cheveux, avec une ombre de contact légère.

CONSERVE À L'IDENTIQUE :
- Visage : mêmes traits, expression, teint, âge, lunettes et pilosité. Il reste une photographie, sans dessin, lissage ni embellissement.
- Cheveux : même couleur, longueur et forme.
- Corps : même style cartoon à aplats, mêmes contours foncés et couleurs. Tout ceci reste : ${parts}.${name ? `\n- Texte sur le maillot : « ${name} ».` : ""}
- Mise en page : même pose, grosse tête, proportions, cadrage, bordure blanche d'autocollant, ligne de découpe en pointillés et ciseaux.

RÉSULTAT : une seule image avec ce seul personnage, même format portrait, fond blanc uni. N'ajoute aucun objet, texte ni filigrane.`,
};

export function buildPrompt(manifest, look, lang, name = "") {
    const parts = SLOTS
        .filter((slot) => look[slot] !== "none")
        .map((slot) => manifest.slots[slot].find((p) => p.id === look[slot])[lang].toLowerCase())
        .join(", ");
    const jersey = manifest.slots.torso.find((p) => p.id === look.torso)?.name;
    return TEMPLATES[lang]({parts, name: jersey ? name.trim().toUpperCase().slice(0, 9) : ""});
}
