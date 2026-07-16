import { useTranslation } from 'react-i18next'
import { Crop, Moon, Sun, Languages, Code2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/hooks/use-theme'

export function Header() {
  const { t, i18n } = useTranslation()
  const { resolved, setMode } = useTheme()

  const toggleLang = () => {
    void i18n.changeLanguage(i18n.language === 'vi' ? 'en' : 'vi')
  }

  const toggleTheme = () => {
    setMode(resolved === 'dark' ? 'light' : 'dark')
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur supports-backdrop-filter:bg-card/60">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <Crop className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <h1 className="text-sm font-semibold tracking-tight sm:text-base">{t('app.title')}</h1>
          <p className="hidden text-xs text-muted-foreground sm:block">{t('app.tagline')}</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleLang}
          title={t('header.language')}
          aria-label={t('header.language')}
        >
          <Languages />
          <span className="uppercase">{i18n.language === 'vi' ? 'VI' : 'EN'}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          title={resolved === 'dark' ? t('header.themeLight') : t('header.themeDark')}
          aria-label="Toggle theme"
        >
          {resolved === 'dark' ? <Sun /> : <Moon />}
        </Button>
        <Button variant="ghost" size="icon" asChild>
          <a
            href="https://github.com/ocampoje17/image-cropper-web"
            target="_blank"
            rel="noopener noreferrer"
            title={t('app.github')}
            aria-label={t('app.github')}
          >
            <Code2 />
          </a>
        </Button>
      </div>
    </header>
  )
}
