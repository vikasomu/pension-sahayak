import { cache } from 'react';
import { cookies } from 'next/headers';
import hi from '../messages/hi.json';
import en from '../messages/en.json';
export const getLocale = cache(async () => (await cookies()).get('pension_locale')?.value === 'en' ? 'en' : 'hi');
export const messages = { hi, en };
