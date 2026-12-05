const nav = document.querySelector('.nav')
const navPill = nav.querySelector('.nav__pill')
const navLinks = [...nav.querySelectorAll('.nav__link')]
const sections = navLinks.map((link) => document.querySelector(link.getAttribute('href')))

function place(pill, item) {
  pill.style.width = `${item.offsetWidth}px`
  pill.style.height = `${item.offsetHeight}px`
  pill.style.transform = `translate(${item.offsetLeft}px, ${item.offsetTop}px)`
}

function setNav(link) {
  navLinks.forEach((item) => {
    const on = item === link
    item.classList.toggle('nav__link--on', on)
    item.toggleAttribute('aria-current', on)
  })
  place(navPill, link)
}

let scrollLock = false
navLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault()
    const section = document.querySelector(link.getAttribute('href'))
    scrollLock = true
    setNav(link)
    section.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.setTimeout(() => { scrollLock = false }, 800)
  })
})

const spy = new IntersectionObserver((entries) => {
  if (scrollLock) return
  const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
  if (!visible) return
  const link = navLinks.find((item) => item.getAttribute('href') === `#${visible.target.id}`)
  if (link) setNav(link)
}, { rootMargin: '-30% 0px -55% 0px', threshold: [0.15, 0.4] })
sections.forEach((section) => spy.observe(section))

function bindSwitch(root, buttonSelector, onClass, attr, panels) {
  const pill = root.querySelector('[class$="__pill"]')
  const buttons = [...root.querySelectorAll(buttonSelector)]
  const show = (button) => {
    const name = button.dataset[attr]
    buttons.forEach((item) => {
      const on = item === button
      item.classList.toggle(onClass, on)
      item.setAttribute('aria-selected', String(on))
    })
    panels.forEach((panel) => { panel.hidden = panel.dataset[attr] !== name && panel.dataset.panel !== name && panel.dataset.feature !== name })
    panels.forEach((panel) => {
      const key = panel.dataset.panel || panel.dataset.feature
      panel.hidden = key !== name
    })
    place(pill, button)
  }
  buttons.forEach((button) => button.addEventListener('click', () => show(button)))
  show(buttons.find((button) => button.classList.contains(onClass)) || buttons[0])
  return () => place(pill, buttons.find((button) => button.classList.contains(onClass)))
}

const week = document.querySelector('.week__tabs')
const refreshWeek = bindSwitch(week, '.week__tab', 'week__tab--on', 'week', [...document.querySelectorAll('.week__panel')])
const menu = document.querySelector('.menu')
const refreshMenu = bindSwitch(menu, '.menu__btn', 'menu__btn--on', 'feature', [...document.querySelectorAll('.panel')])

const bill = document.querySelector('.bill')
const billPill = bill.querySelector('.bill__pill')
const billButtons = [...bill.querySelectorAll('.bill__btn')]
const prices = [...document.querySelectorAll('.plan__price b')]
function setBill(button) {
  billButtons.forEach((item) => {
    const on = item === button
    item.classList.toggle('bill__btn--on', on)
    item.setAttribute('aria-pressed', String(on))
  })
  const yearly = button.dataset.bill === 'year'
  prices.forEach((node) => {
    const amount = yearly ? node.dataset.year : node.dataset.month
    node.textContent = `$${amount}`
  })
  place(billPill, button)
}
billButtons.forEach((button) => button.addEventListener('click', () => setBill(button)))
setBill(billButtons[0])

document.querySelectorAll('.faq__item button').forEach((button) => {
  button.addEventListener('click', () => {
    const item = button.closest('.faq__item')
    const open = item.classList.contains('faq__item--open')
    document.querySelectorAll('.faq__item').forEach((other) => {
      other.classList.remove('faq__item--open')
      other.querySelector('button').setAttribute('aria-expanded', 'false')
    })
    if (!open) {
      item.classList.add('faq__item--open')
      button.setAttribute('aria-expanded', 'true')
    }
  })
})

const themeButton = document.querySelector('.theme')
const savedTheme = localStorage.getItem('rivo-theme')
if (savedTheme === 'dark') document.documentElement.classList.add('dark')
themeButton.setAttribute('aria-pressed', String(document.documentElement.classList.contains('dark')))
themeButton.addEventListener('click', () => {
  const dark = document.documentElement.classList.toggle('dark')
  themeButton.setAttribute('aria-pressed', String(dark))
  localStorage.setItem('rivo-theme', dark ? 'dark' : 'light')
})

function openDialog(id) {
  const dialog = document.getElementById(id)
  dialog.querySelector('.dialog__error').textContent = ''
  dialog.showModal()
}
document.querySelectorAll('[data-open]').forEach((button) => {
  button.addEventListener('click', () => openDialog(button.dataset.open))
})
document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => button.closest('dialog').close())
})
document.querySelectorAll('.dialog form').forEach((form) => {
  form.addEventListener('submit', (event) => {
    const error = form.querySelector('.dialog__error')
    const email = form.querySelector('input[type="email"]')
    if (!email.value.trim() || !email.checkValidity()) {
      event.preventDefault()
      error.textContent = 'Enter a valid work email.'
      return
    }
    const size = form.querySelector('input[name="size"]')
    if (size && !/^\d+$/.test(size.value.trim())) {
      event.preventDefault()
      error.textContent = 'Team size should be a number.'
      return
    }
    error.textContent = ''
    form.reset()
  })
})

function refresh() {
  setNav(navLinks.find((link) => link.classList.contains('nav__link--on')) || navLinks[0])
  refreshWeek()
  refreshMenu()
  setBill(billButtons.find((button) => button.classList.contains('bill__btn--on')) || billButtons[0])
}
window.addEventListener('resize', refresh)
document.fonts.ready.then(refresh)
refresh()
