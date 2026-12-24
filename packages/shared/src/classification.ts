/**
 * Starter categories copied into each new business. They are ordinary rows afterwards, so an owner can rename them or
 * add categories without a schema change. Behaviour comes from the flags, never from the name.
 */
export const DEFAULT_CATEGORIES = [
  { code: 'BROILER', purpose: 'BROILER', nameEn: 'Broiler', nameMr: 'ब्रॉयलर', nameHi: 'ब्रॉयलर', aliases: 'boiler, बॉयलर, मांसल कोंबडी', eggShellColour: 'NOT_APPLICABLE', defaultStage: 'CHICK', defaultSex: 'MIXED', marketsByWeight: true },
  { code: 'BROILER_BREEDER', purpose: 'BROILER_BREEDER', nameEn: 'Broiler breeder (parent)', nameMr: 'ब्रॉयलर ब्रीडर (पालक पक्षी)', nameHi: 'ब्रॉयलर ब्रीडर (पैरेंट)', aliases: 'parent stock, PS', eggShellColour: 'BROWN', defaultStage: 'BREEDER', defaultSex: 'MIXED', tracksEggs: true, tracksHatchingEggs: true, tracksSex: true },
  { code: 'LAYER_WHITE', purpose: 'LAYER', nameEn: 'Layer, white eggs', nameMr: 'लेयर, पांढरी अंडी', nameHi: 'लेयर, सफेद अंडे', aliases: 'white layer, अंड्याची कोंबडी', eggShellColour: 'WHITE', defaultStage: 'CHICK', defaultSex: 'FEMALE', tracksEggs: true },
  { code: 'LAYER_BROWN', purpose: 'LAYER', nameEn: 'Layer, brown eggs', nameMr: 'लेयर, तपकिरी अंडी', nameHi: 'लेयर, भूरे अंडे', aliases: 'brown layer', eggShellColour: 'BROWN', defaultStage: 'CHICK', defaultSex: 'FEMALE', tracksEggs: true },
  { code: 'LAYER_BREEDER', purpose: 'LAYER_BREEDER', nameEn: 'Layer breeder', nameMr: 'लेयर ब्रीडर', nameHi: 'लेयर ब्रीडर', aliases: 'layer parent', eggShellColour: 'WHITE', defaultStage: 'BREEDER', defaultSex: 'MIXED', tracksEggs: true, tracksHatchingEggs: true, tracksSex: true },
  { code: 'COCKEREL', purpose: 'COCKEREL_GROWOUT', nameEn: 'Cockerel (young male)', nameMr: 'कॉकरेल (नर पक्षी)', nameHi: 'कॉकरेल (नर मुर्गा)', aliases: 'cockrel, कोंबडा, मुर्गा', eggShellColour: 'NOT_APPLICABLE', defaultStage: 'GROWER', defaultSex: 'MALE', marketsByWeight: true },
  { code: 'PULLET', purpose: 'PULLET_GROWOUT', nameEn: 'Pullet (young female)', nameMr: 'पुलेट (तलंग)', nameHi: 'पुलेट (पठोर)', aliases: 'तलंग, grower', eggShellColour: 'NOT_APPLICABLE', defaultStage: 'PULLET', defaultSex: 'FEMALE' },
] as const;

/** Cockerels and other male-only flocks never lay, so an egg colour on them is always a data-entry error. */
export function classificationError(c: { purpose: string; sex: string; eggShellColour: string }): string | null {
  if ((c.purpose === 'COCKEREL_GROWOUT' || c.sex === 'MALE') && c.eggShellColour !== 'NOT_APPLICABLE') return 'MALE_HAS_NO_EGG_COLOUR';
  if (c.purpose === 'COCKEREL_GROWOUT' && c.sex !== 'MALE') return 'COCKEREL_MUST_BE_MALE';
  if (c.purpose === 'PULLET_GROWOUT' && c.sex !== 'FEMALE') return 'PULLET_MUST_BE_FEMALE';
  return null;
}
