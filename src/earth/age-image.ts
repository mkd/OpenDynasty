// SPDX-License-Identifier: AGPL-3.0-only
import { mediaPath } from './media.ts'

// A relative URL in a CSS variable can resolve against the compiled
// stylesheet in assets/. Resolve against the app's base, including subpaths.
export function ageImage(age:number,base=document.baseURI) {
  const url=new URL(mediaPath('panoramas/age-'+age+'.webp'),base)
  return 'url('+JSON.stringify(url.href)+')'
}
