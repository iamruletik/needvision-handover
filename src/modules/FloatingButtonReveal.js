import { gsap } from '../core/gsap'
import { Module } from '../core/Module'
import { MENU_OPEN_EVENT, MENU_CLOSED_EVENT } from './HeaderCompact'

//Floating CTA (Webflow component "floating-button") — parked just below the viewport on mount,
//rises to its Webflow position once the preloader / eye transition is done.
//Distance is measured, so the pill starts fully off screen whatever its size or bottom margin.
//Any page with the component gets it; pages without it skip silently.
//Also keeps the room the pill takes at the viewport bottom (its height + bottom margin) on <body>
//as --layout--floating-button-space, for sections that clear it (main.css "Hero Wrapper Padding").

const CONTENT_SELECTOR = '.floating-button-content'
const SPACE_PROPERTY = '--layout--floating-button-space'

const REVEAL_DELAY = 0
const REVEAL_DURATION = 0.4
const REVEAL_EASE = 'expo.out'
const MENU_SLIDE_DURATION = 0.7
const MENU_SLIDE_OUT_EASE = 'power2.inOut'
const MENU_SLIDE_IN_EASE = 'power2.inOut'

export class FloatingButtonReveal extends Module {

    setup() {
        this.contents = [...document.querySelectorAll(CONTENT_SELECTOR)]
        if (this.contents.length === 0) return

        this.menuSlide = gsap.timeline({ paused: true, defaults: { duration: MENU_SLIDE_DURATION, ease: 'none' } })
        this.listen(document, MENU_OPEN_EVENT, () => this.hideForMenu())
        this.listen(document, MENU_CLOSED_EVENT, () => this.seekMenuSlide(0, MENU_SLIDE_IN_EASE))

        this.isRevealed = false
        this.contents.forEach((content) => gsap.set(content, { y: this.offscreenDistance(content) }))

        this.writeSpace()
        if ('ResizeObserver' in window) {
            this.observe(new ResizeObserver(() => this.writeSpace())).observe(this.contents[0])
        }
    }

    //Called once the screen is visible
    reveal() {
        if (!this.contents?.length || this.isRevealed) return
        this.isRevealed = true
        this.playIn()
    }

    //Helpers

    //offsetHeight — layout height, unaffected by the parked y offset
    writeSpace() {
        let content = this.contents[0]
        let bottomMargin = parseFloat(getComputedStyle(content).marginBottom) || 0
        document.body.style.setProperty(SPACE_PROPERTY, `${content.offsetHeight + bottomMargin}px`)
    }

    //From its resting top edge to just past the viewport bottom
    offscreenDistance(content) {
        let restingTop = content.getBoundingClientRect().top - (gsap.getProperty(content, 'y') || 0)
        return Math.max(0, window.innerHeight - restingTop)
    }

    //Animations

    hideForMenu() {
        if (this.menuSlide.progress() > 0) {
            this.seekMenuSlide(MENU_SLIDE_DURATION, MENU_SLIDE_OUT_EASE)
            return
        }
        this.menuSlide.clear()
        for (let wrapper of document.querySelectorAll('.floating-button-wrapper')) {
            let button = wrapper.querySelector('.call-to-action')
            if (!button) continue
            let distance = Math.max(0, window.innerHeight - button.getBoundingClientRect().top + this.contentOffset(button))
            this.menuSlide.to(wrapper, { y: distance }, 0)
        }
        if (this.menuSlide.duration()) this.seekMenuSlide(MENU_SLIDE_DURATION, MENU_SLIDE_OUT_EASE)
    }

    seekMenuSlide(time, ease) {
        this.menuSlideTween?.kill()
        if (this.menuSlide.time() === time) return
        this.menuSlideTween = this.menuSlide.tweenTo(time, { ease })
    }

    contentOffset(button) {
        let content = button.closest(CONTENT_SELECTOR)
        return content ? Number(gsap.getProperty(content, 'y')) : 0
    }

    playIn() {
        this.animate(gsap.to(this.contents, {
            y: 0,
            duration: REVEAL_DURATION,
            delay: REVEAL_DELAY,
            ease: REVEAL_EASE,
            onComplete: () => gsap.set(this.contents, { clearProps: 'transform' }),
        }))
    }

    destroy() {
        this.menuSlideTween?.kill()
        this.menuSlide?.revert()
        super.destroy()
        if (this.contents?.length) gsap.set(this.contents, { clearProps: 'transform' })
        document.body.style.removeProperty(SPACE_PROPERTY)
        this.contents = []
    }
}
