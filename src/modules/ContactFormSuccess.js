import { Module } from '../core/Module'

import { gsap } from '../core/gsap'

const FORM_CONTAINER_SELECTOR = '.contacts-form-wrap .w-form, .contacts-form-wrap.w-form'
const BUTTON_SELECTOR = '.footer_form-marquee-btn'
const BUTTON_ANCHOR_CLASS = 'contact-submit-status-anchor'
const PROGRESS_DURATION = 1000
const SENT_DURATION = 3000
const MARQUEE_SPEED = 48
const MAX_FRAME_SECONDS = 0.05
const PROGRESS_EASE = 'power2.inOut'
const LABEL_TRANSITION_DURATION = 0.4
const PROGRESS_PROPERTY = '--contact-submit-progress'
const IDLE_LABEL = 'ПРЕДЛОЖИТЬ ВСТРЕЧУ'
const SENDING_LABEL = 'ОТПРАВЛЯЕМ'
const SENT_LABEL = 'ОТПРАВЛЕНО'

export class ContactFormSuccess extends Module {

    setup() {
        this.forms = []
        let visibility = this.observe(new IntersectionObserver((entries) => {
            for (let entry of entries) {
                let state = this.forms.find((state) => state.button === entry.target)
                if (state) state.isVisible = entry.isIntersecting
            }
        }))

        for (let container of document.querySelectorAll(FORM_CONTAINER_SELECTOR)) {
            let form = container.querySelector('form')
            let button = form?.querySelector(BUTTON_SELECTOR)
            let success = container.querySelector('.w-form-done')
            let failure = container.querySelector('.w-form-fail')
            if (!button || !success) continue

            let status = document.createElement('span')
            status.className = 'contact-submit-status'
            status.setAttribute('aria-hidden', 'true')
            let mask = document.createElement('span')
            mask.className = 'contact-submit-status__mask'
            let line = document.createElement('span')
            line.className = 'contact-submit-status__line'
            let marquee = document.createElement('span')
            marquee.className = 'contact-submit-status__marquee'
            line.append(marquee)
            mask.append(line)
            status.append(mask)
            button.append(status)

            let needsAnchor = getComputedStyle(button).position === 'static'
            if (needsAnchor) button.classList.add(BUTTON_ANCHOR_CLASS)
            let state = { form, button, success, failure, status, mask, line, marquee, needsAnchor, originalDisplay: form.style.display,
                label: IDLE_LABEL, offset: 0, isVisible: false }
            this.forms.push(state)
            visibility.observe(button)
            this.renderMarquee(state, 0)
            this.listen(form, 'submit', (event) => this.start(state, event), { capture: true })

            let observer = this.observe(new MutationObserver(() => this.handleResult(state)))
            observer.observe(success, { attributes: true, attributeFilter: ['style'] })
            if (failure) observer.observe(failure, { attributes: true, attributeFilter: ['style'] })
        }

        if (!this.forms.length) return
        let lastFrame = performance.now()
        this.loop(() => {
            let now = performance.now()
            let distance = MARQUEE_SPEED * Math.min(MAX_FRAME_SECONDS, (now - lastFrame) / 1000)
            lastFrame = now
            for (let state of this.forms) {
                if (state.isVisible) this.renderMarquee(state, distance)
            }
        })
    }

    start(state, event) {
        if (state.phase) {
            event.preventDefault()
            event.stopImmediatePropagation()
            return
        }

        state.progressComplete = false
        state.submissionSucceeded = false
        if (state.failure) state.failure.style.display = 'none'
        this.setPhase(state, 'sending', SENDING_LABEL, () => {
            this.animateProgress(state, 1, () => {
                state.progressComplete = true
                this.showSent(state)
            })
        })
    }

    setPhase(state, phase, label, onLabelEntry) {
        state.phase = phase
        state.status.dataset.phase = phase
        this.changeLabel(state, label)
        onLabelEntry?.()
    }

    changeLabel(state, label) {
        if (state.label === label) return
        this.clearLabelTransition(state)
        if (state.isVisible) {
            state.outgoingLine = state.line.cloneNode(true)
            state.mask.prepend(state.outgoingLine)
        }

        state.label = label
        state.offset = 0
        state.marquee.replaceChildren()
        this.renderMarquee(state, 0)
        if (!state.outgoingLine) return

        state.labelTween = gsap.timeline({
            defaults: { duration: LABEL_TRANSITION_DURATION, ease: PROGRESS_EASE },
            onComplete: () => this.clearLabelTransition(state),
        })
        state.labelTween.to(state.outgoingLine, { yPercent: -100, opacity: 0 }, 0)
        state.labelTween.fromTo(state.line, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1 }, 0)
    }

    clearLabelTransition(state) {
        state.labelTween?.kill()
        state.outgoingLine?.remove()
        state.outgoingLine = undefined
        gsap.set(state.line, { clearProps: 'transform,opacity' })
    }

    animateProgress(state, progress, onComplete) {
        state.progressTween?.kill()
        state.progressTween = gsap.to(state.status, {
            [PROGRESS_PROPERTY]: progress,
            duration: PROGRESS_DURATION / 1000,
            ease: PROGRESS_EASE,
            onComplete,
        })
    }

    renderMarquee(state, distance) {
        let { status, marquee } = state
        let viewportWidth = status.clientWidth
        if (!viewportWidth) return

        state.offset += distance
        let first = marquee.firstElementChild
        let firstWidth = first?.getBoundingClientRect().width
        while (firstWidth > 0 && state.offset >= firstWidth) {
            state.offset -= firstWidth
            first.remove()
            first = marquee.firstElementChild
            firstWidth = first?.getBoundingClientRect().width
        }

        while (!marquee.firstElementChild || marquee.scrollWidth < viewportWidth + state.offset) {
            let item = document.createElement('span')
            item.textContent = `\\\\ ${state.label} `
            marquee.append(item)
            if (!item.offsetWidth) break
        }
        marquee.style.transform = `translateX(${-state.offset}px)`
    }

    handleResult(state) {
        if (state.phase !== 'sending' || state.submissionSucceeded) return
        if (getComputedStyle(state.success).display !== 'none') {
            let restoreFocus = state.success.contains(document.activeElement)
            state.success.style.display = 'none'
            state.form.style.display = state.originalDisplay
            if (restoreFocus) state.button.focus({ preventScroll: true })
            state.submissionSucceeded = true
            this.showSent(state)
        } else if (state.failure && getComputedStyle(state.failure).display !== 'none') {
            this.restoreButton(state)
        }
    }

    showSent(state) {
        if (!state.submissionSucceeded || !state.progressComplete || state.phase !== 'sending') return

        this.setPhase(state, 'sent', SENT_LABEL, () => {
            state.timer = setTimeout(() => {
                this.setPhase(state, 'resetting', IDLE_LABEL, () => {
                    state.form.reset()
                    this.animateProgress(state, 0, () => this.restoreButton(state))
                })
            }, SENT_DURATION)
        })
    }

    restoreButton(state) {
        clearTimeout(state.timer)
        state.progressTween?.kill()
        state.status.style.removeProperty(PROGRESS_PROPERTY)
        state.timer = undefined
        state.phase = null
        this.changeLabel(state, IDLE_LABEL)
        delete state.status.dataset.phase
    }

    destroy() {
        super.destroy()
        this.forms?.forEach((state) => {
            this.restoreButton(state)
            this.clearLabelTransition(state)
            state.status.remove()
            if (state.needsAnchor) state.button.classList.remove(BUTTON_ANCHOR_CLASS)
        })
    }
}
