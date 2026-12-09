'use client'
import Icon from './Icon'
import VaultLogo from './VaultLogo'

// v18: расмий «MIŞ» историясидаги визуал қўлланма слайдлари — жонли (анимацияли) намуна схемалар билан.
// demo: 'vault' — Shaxsiy seyf + PIN;  'hidden' — яширин чатлар (4 сония);  'protect' — махфий чатлар ҳимояси.

function PhoneFrame({ children, className = '' }) {
  return <div className={'gd-phone ' + className}><div className="gd-notch" />{children}</div>
}

function Row({ name, sub, ava, lock, pin, cls = '' }) {
  return (
    <div className={'gd-row ' + cls}>
      {ava || <span className="gd-ava">{name.charAt(0)}</span>}
      <span className="gd-row-text"><b>{name}{lock && <Icon name="lock" size={11} strokeWidth={2.6} />}</b><i>{sub}</i></span>
      {pin && <Icon name="pinned" size={12} className="gd-pin" />}
    </div>
  )
}

function VaultDemo({ t }) {
  return (
    <PhoneFrame className="gd-vault">
      <div className="gd-title">{t('chatsTitle')}</div>
      <Row name={t('savedMessages')} sub={t('vaultLockedLine')} ava={<VaultLogo size={30} />} lock pin cls="hl" />
      <Row name="Aziz" sub="Salom! 👋" />
      <div className="gd-pin-sheet">
        <VaultLogo size={34} />
        <div className="gd-dots"><i /><i /><i /><i /></div>
        <div className="gd-keys">{['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => <span key={k}>{k}</span>)}</div>
        <span className="gd-ok"><Icon name="check" size={18} strokeWidth={3} /></span>
      </div>
    </PhoneFrame>
  )
}

function HiddenDemo({ t }) {
  return (
    <PhoneFrame className="gd-hidden">
      <div className="gd-title press">
        {t('chatsTitle')}
        <span className="gd-finger" />
        <span className="gd-bar"><i /></span>
        <span className="gd-sec">4s</span>
      </div>
      <Row name={t('savedMessages')} sub={t('savedSub')} ava={<VaultLogo size={30} />} pin />
      <Row name="Market 24" sub="Buyurtma tayyor ✅" />
      <div className="gd-hidden-panel">
        <div className="gd-title small"><Icon name="eyeOff" size={13} strokeWidth={2.2} /> {t('hiddenChats')}</div>
        <Row name="Dilnoza" sub="🤫 …" />
        <Row name="Bank" sub="•••• 2024" />
      </div>
    </PhoneFrame>
  )
}

function ProtectDemo({ t }) {
  return (
    <PhoneFrame className="gd-protect">
      <div className="gd-title">{t('chatsTitle')}</div>
      <Row name="Dilnoza" sub="Ertaga uchrashamizmi?" cls="hold" />
      <div className="gd-menu">
        <span><Icon name="pinned" size={13} /> {t('chatPin')}</span>
        <span className="hl"><Icon name="eyeOff" size={13} /> {t('chatHide')}</span>
      </div>
      <div className="gd-bubble">
        Salom! Soat 10:00 da <small>{t('editedTag')} · 12:41</small>
      </div>
      <span className="gd-shield"><Icon name="shield" size={30} strokeWidth={1.9} /><b>PIN</b></span>
    </PhoneFrame>
  )
}

const DEMOS = { vault: VaultDemo, hidden: HiddenDemo, protect: ProtectDemo }

export default function GuideSlide({ story, t }) {
  const Demo = DEMOS[story.demo]
  return (
    <div className={'story-media story-slide guide-slide gd-' + story.demo}>
      <span className="gd-badge">{t('guideNewBadge')}</span>
      <h3>{t(story.title)}</h3>
      {Demo && <Demo t={t} />}
      <ol className="gd-steps">
        {story.steps.map((k, i) => <li key={k}><b>{i + 1}</b><span>{t(k)}</span></li>)}
      </ol>
    </div>
  )
}
