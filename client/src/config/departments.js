import {
  LuShirt, LuToyBrick, LuCookingPot, LuLamp, LuDumbbell, LuSmartphone, LuPill,
  LuSparkles, LuBaby, LuScissors, LuShoppingBasket, LuTag,
} from 'react-icons/lu';
import { GiRunningShoe } from 'react-icons/gi';
import { FaPersonDress, FaChild } from 'react-icons/fa6';

// Department ki shakal: icon + rang (jab tak picture na ho). Key = Category ka slug.
// Pictures: public/images/departments/<slug>.jpg (README wahin hai).
export const DEPARTMENT_LOOK = {
  'men-wear':               { icon: LuShirt,          color: '#285090' },
  'women-wear':             { icon: FaPersonDress,    color: '#BE3C69' },
  'kids-wear':              { icon: FaChild,          color: '#E28C14' },
  'phones-and-electronics': { icon: LuSmartphone,     color: '#008096' },
  'grocery':                { icon: LuShoppingBasket, color: '#3E8C42' },
  'shoes':                  { icon: GiRunningShoe,    color: '#3C5A5A' },
  'toys':                   { icon: LuToyBrick,       color: '#9650C8' },
  'crockery':               { icon: LuCookingPot,     color: '#B07832' },
  'home-decor':             { icon: LuLamp,           color: '#B07832' },
  'fitness':                { icon: LuDumbbell,       color: '#D24628' },
  'medicine':               { icon: LuPill,           color: '#108074' },
  'skin-care':              { icon: LuSparkles,       color: '#C47064' },
  'baby-and-maternity-care':{ icon: LuBaby,           color: '#6096CD' },
  'hair-care':              { icon: LuScissors,       color: '#8C4282' },
};

export const FALLBACK_LOOK = { icon: LuTag, color: '#0047AB' };

export const lookFor = (slug) => DEPARTMENT_LOOK[slug] || FALLBACK_LOOK;

export const departmentImagePath = (slug) => `/images/departments/${slug}.jpg`;
export const heroImagePath = (slug) => `/images/departments/hero-${slug}.jpg`;
