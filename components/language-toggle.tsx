'use client';

import { Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/components/language-provider';

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  const next = lang === 'en' ? 'am' : 'en';
  const label = lang === 'en' ? 'አማ' : 'EN';
  return (
    <Button
      variant="ghost"
      size="sm"
      className="rounded-full text-gray-700 gap-1"
      onClick={() => setLang(next)}
      aria-label="Change language"
      title={lang === 'en' ? 'Switch to Amharic' : 'Switch to English'}
    >
      <Globe className="h-4 w-4" />
      {label}
    </Button>
  );
}
