import {readable} from './policy.js?v=0914'
import {context} from './scene.js?v=0914'
import * as core from './core.js?v=0914'
import {common,chatRules} from './schema.js?v=0914'
export {COLLECT,CARD,FAMILY} from './prompts.js?v=0914'
export const REVIEW=common+' '+chatRules+' Only update existing open schedules and absences with matching ref and explicit evidence. Never add facts.'
export function payload(x,opts,ids,state) {
  const input = { dictionary:state.dictionary||[], speakers:[x.name1,x.name2,x.characters?.[x.characterId]?.name].filter(Boolean), ...core.relevantFacts(core.preparePlans(state,x.chat).next, x.chat, ids, opts.fade), ...context(x.chat.map(m=>readable(m,opts.includeHidden)?{...m,is_system:false}:{mes:""}),ids) };
  if (opts.reference) {
    const card = x.characters?.[x.characterId];
    input.reference = { note: 'Context only, never evidence', character: card?.description?.slice(0, 4500), persona: x.powerUserSettings?.persona_description?.slice(0, 2500) };
  }
  return input;
}
