import barba from '@barba/core'
import { gsap } from '../core/gsap'
import { Module } from '../core/Module'
import { EyeIdle } from './EyeIdle'
import { SplitBlurReveal } from './SplitBlurReveal'
import { CasesIntro } from './CasesIntro'

//Cases carousel on the home page. The line of cards (.case_cards-line) moves,
//the single tag above it (.case_tag-text) stays and swaps its text from the active card's
//hidden .case_tag-text-base — lines leave upward, the new ones rise in (SplitBlurReveal).
//Drag follows the pointer and settles on release; dots, card clicks and a custom
//cursor over the click zone. The section's scroll-in intro lives in CasesIntro.

//Read by main.css "Cases Container" to place .case_slider-tag above the cards
const CARDS_SPACE_PROPERTY = '--cases-cards-space'
const TRACK_DURATION = 0.55
const TRAILING_COPIES = 2
const CONTENT_DURATION = 0.4
const HOVER_DURATION = 0.4
const BACKGROUND_DURATION = 0.8
const DOT_DURATION = 0.4
//On the active .case_card — main.css "Cases Slider Links" lets only its link take clicks;
//on an idle card the click falls through to the card and selects it
const ACTIVE_CARD_CLASS = 'is-case-active'
const DRAG_MINIMUM = 10

//Eye Cursor — snaps to the pointer on enter (no glide from where it left) and pops in
const CURSOR_POP_FROM_SCALE = 0.3
const CURSOR_POP_DURATION = 0.45
const CURSOR_POP_EASE = 'back.out(2.2)'
const CURSOR_HIDE_DURATION = 0.2
const CURSOR_HIDE_EASE = 'power2.in'

const IDLE_BORDER = '#ffffff'
const HOVER_BORDER = 'rgba(255,255,255,0)'
const IDLE_BACKGROUND = '#ffffff'
const HOVER_BACKGROUND = '#8F8E84'

export class CasesSlider extends Module {

    setup() {
        this.slides = [...document.querySelectorAll('.case_card')]
        this.cardsLine = document.querySelector('.case_cards-line')
        if (this.slides.length === 0 || !this.cardsLine) return

        this.totalSlides = this.slides.length
        this.activeIndex = 0
        this.trackPosition = { index: 0 }
        this.cardsByIndex = this.slides.map((slide) => [slide])
        this.loopCopies = []
        this.hasWrappedTrack = false

        this.syncDotCount()
        this.dots = [...document.querySelectorAll('.cases_slider-dot')]
        this.backgroundImages = [...document.querySelectorAll('.case_bg-image')]
        this.fractionText = document.querySelector('.cases_fraction-txt')
        //The tag OUTSIDE the moving line — cards carry hidden .case_tag-text-base sources
        this.tagText = document.querySelector('.case_card-wrapper > .case_tag-text')
            || document.querySelector('.case_tag-text')
        this.tagReveal = this.tagText ? new SplitBlurReveal(this.tagText, { trigger: 'manual' }).mount() : null
        this.tagTargetText = null
        this.tagSwapId = 0
        if (this.totalSlides > 1) this.buildLoop()
        this.intro = new CasesIntro([...this.slides, ...this.loopCopies], this.tagReveal).mount()

        gsap.set(this.backgroundImages, { opacity: 0 })

        this.bindCustomCursor()
        if (this.totalSlides > 1) {
            this.bindDrag()
            this.bindDots()
            this.bindCardHovers()
        }

        this.update(0)

        this.observe(new ResizeObserver(() => this.measureTrack())).observe(this.slides[0])

        this.bindCardsSpace()
    }

    //Called once the screen is visible
    reveal() {
        this.intro?.reveal()
    }

    //Top of the cards to the track's bottom. On the container, so it leaves with the page on a Barba swap.
    //offsetTop is relative to the track (position: relative) and ignores the line's x
    bindCardsSpace() {
        let container = this.cardsLine.closest('.cases-container')
        let track = this.cardsLine.closest('.cases_slider-track')
        if (!container || !track) return

        let writeCardsSpace = () => {
            container.style.setProperty(CARDS_SPACE_PROPERTY, `${track.offsetHeight - this.cardsLine.offsetTop}px`)
        }
        writeCardsSpace()
        this.observe(new ResizeObserver(writeCardsSpace)).observe(track)
    }

    //Webflow usually has a static dot count — remove extras, clone missing from the first
    syncDotCount() {
        let container = document.querySelector('.cases_slider-dots')
        if (!container) return

        let existing = [...container.querySelectorAll('.cases_slider-dot')]
        while (existing.length > this.totalSlides) existing.pop().remove()

        if (existing.length > 0 && existing.length < this.totalSlides) {
            let template = existing[0]
            while (existing.length < this.totalSlides) {
                let clone = template.cloneNode(true)
                clone.classList.remove('active')
                let fullImage = clone.querySelector('.cases_slider-dot-full')
                let emptyImage = clone.querySelector('.cases_slider-dot-empty')
                if (fullImage) fullImage.style.opacity = '0'
                if (emptyImage) emptyImage.style.opacity = '1'
                container.appendChild(clone)
                existing.push(clone)
            }
        }
    }

    //Custom cursor over the click zone — leads to the active case page

    bindCustomCursor() {
        let clickZone = document.querySelector('.case-click-zone')
        let cursorIcon = document.querySelector('.case-mouse-click')
        if (!clickZone || !cursorIcon) return

        clickZone.style.cursor = 'none'
        cursorIcon.style.cssText += `
            position: fixed !important;
            pointer-events: none !important;
            z-index: 9999 !important;
            opacity: 0 !important;
            transition: opacity 0.2s ease !important;
        `
        //Centred by GSAP, not a CSS transform — so the pop / press can scale the icon itself
        gsap.set(cursorIcon, { xPercent: -50, yPercent: -50 })

        const moveX = gsap.quickTo(cursorIcon, 'left', { duration: 0.25, ease: 'power3.out' })
        const moveY = gsap.quickTo(cursorIcon, 'top', { duration: 0.25, ease: 'power3.out' })

        //Eye icon: retina follows the mouse, blinks now and then while showing.
        //Pop / press scale the whole icon (its centring xPercent / yPercent is kept)
        let popTarget = cursorIcon
        this.eyeIdle = new EyeIdle(cursorIcon, popTarget)
        if (popTarget) gsap.set(popTarget, { scale: CURSOR_POP_FROM_SCALE })

        //Second arg to a quickTo = start value: jumps there instead of gliding from the last spot
        this.listen(clickZone, 'mouseenter', (event) => {
            moveX(event.clientX, event.clientX)
            moveY(event.clientY, event.clientY)
            cursorIcon.style.opacity = '1'
            if (popTarget) {
                this.cursorPopTween?.kill()
                this.cursorPopTween = gsap.fromTo(popTarget,
                    { scale: CURSOR_POP_FROM_SCALE },
                    { scale: 1, duration: CURSOR_POP_DURATION, ease: CURSOR_POP_EASE, overwrite: 'auto' }
                )
            }
            this.eyeIdle.follow(event.clientX, event.clientY)
            this.eyeIdle.start()
        })
        this.listen(clickZone, 'mouseleave', () => {
            cursorIcon.style.opacity = '0'
            if (popTarget) {
                this.cursorPopTween?.kill()
                this.cursorPopTween = gsap.to(popTarget, {
                    scale: CURSOR_POP_FROM_SCALE,
                    duration: CURSOR_HIDE_DURATION,
                    ease: CURSOR_HIDE_EASE,
                    overwrite: 'auto',
                })
            }
            this.eyeIdle.stop()
        })
        this.listen(clickZone, 'mousemove', (event) => {
            moveX(event.clientX)
            moveY(event.clientY)
            this.eyeIdle.follow(event.clientX, event.clientY)
        })
        //Blink first, then go — a second click while blinking is ignored.
        //Target: a link inside the active card, else the card's data-href (Webflow attribute)
        this.listen(clickZone, 'click', async () => {
            if (this.isNavigating) return
            let activeSlide = this.slides[this.activeIndex]
            let link = activeSlide?.querySelector('a')?.getAttribute('href') || activeSlide?.getAttribute('data-href')
            if (!link) {
                console.warn('CasesSlider: active case card has no link or data-href', activeSlide)
                return
            }
            this.isNavigating = true
            await this.eyeIdle.blink()
            this.navigate(link)
        })
    }

    //Through Barba — eye transition, page modules swapped like any link. Full load if it can't
    navigate(link) {
        let fallback = (error) => {
            console.warn('CasesSlider: barba.go failed, loading the page normally', error)
            window.location.href = link
        }
        try {
            Promise.resolve(barba.go(link)).catch(fallback)
        } catch (error) {
            fallback(error)
        }
    }

    //Drag

    bindDrag() {
        let dragZone = document.querySelector('.case-drag-zone')
        if (!dragZone || this.cardsLine.contains(dragZone)) {
            dragZone = this.cardsLine.parentElement || this.cardsLine
        }
        dragZone.style.cursor = 'grab'
        dragZone.style.userSelect = 'none'
        dragZone.style.webkitUserSelect = 'none'
        dragZone.style.touchAction = 'pan-y'

        let didDrag = false
        let pressPosition = 0
        let pressX = 0
        let pressY = 0
        let pointerId = null

        //Card links — the browser's native link drag (ghost + URL popover) swallows the pointer
        //stream, so it's cancelled; a drag that ends on a link must not open it either.
        //Both targets: the link may sit in the line above the zone, outside its bubbling path
        let guardTargets = [...new Set([dragZone, this.cardsLine])]
        guardTargets.forEach((target) => {
            this.listen(target, 'dragstart', (event) => event.preventDefault())
            this.listen(target, 'click', (event) => {
                if (!didDrag) return
                event.preventDefault()
                event.stopPropagation()
            }, { capture: true })
        })

        this.listen(dragZone, 'pointerdown', (event) => {
            if (!event.isPrimary || event.button !== 0) return
            pointerId = event.pointerId
            didDrag = false
            pressX = event.clientX
            pressY = event.clientY
        })
        this.listen(document, 'pointermove', (event) => {
            if (event.pointerId !== pointerId || !this.slideStep) return
            let distanceX = event.clientX - pressX
            if (!didDrag) {
                let distanceY = event.clientY - pressY
                if (Math.max(Math.abs(distanceX), Math.abs(distanceY)) < DRAG_MINIMUM) return
                if (Math.abs(distanceY) > Math.abs(distanceX)) {
                    pointerId = null
                    return
                }
                didDrag = true
                dragZone.style.cursor = 'grabbing'
                this.trackTween?.kill()
                pressPosition = this.trackPosition.index
            }
            let position = pressPosition - distanceX / this.slideStep
            this.trackPosition.index = this.hasWrappedTrack ? position : Math.max(0, position)
            this.renderTrack()
        })
        let release = (event) => {
            if (event.pointerId !== pointerId) return
            pointerId = null
            dragZone.style.cursor = 'grab'
            if (didDrag) this.snapTo(Math.round(this.trackPosition.index))
        }
        this.listen(document, 'pointerup', release)
        this.listen(document, 'pointercancel', release)
        this.listen(dragZone, 'click', (event) => {
            let clicked = this.cardUnderPointer(event, dragZone)
            if (!clicked) return
            let index = this.cardsByIndex.findIndex((cards) => cards.includes(clicked))
            if (index >= 0) this.select(index)
        })
    }

    cardUnderPointer(event, dragZone) {
        let x = event?.clientX
        let y = event?.clientY

        if (x != null && y != null) {
            let previousPointerEvents = dragZone.style.pointerEvents
            dragZone.style.pointerEvents = 'none'
            let underneath = document.elementFromPoint(x, y)
            dragZone.style.pointerEvents = previousPointerEvents
            let card = underneath?.closest?.('.case_card')
            if (card) return card
        }
        return event?.target?.closest?.('.case_card') || null
    }

    bindDots() {
        this.dots.forEach((dot, index) => {
            this.listen(dot, 'click', () => {
                this.select(index)
            })
        })
    }

    //Hover on inactive cards only — gray fill, border melts away
    bindCardHovers() {
        this.cardsByIndex.forEach((cards, index) => cards.forEach((slide) => {
            let content = slide.querySelector('.case_card-content')
            if (!content) return

            this.listen(slide, 'mouseenter', () => {
                if (index === this.activeIndex) return
                gsap.to(content, {
                    backgroundColor: HOVER_BACKGROUND,
                    borderColor: HOVER_BORDER,
                    duration: HOVER_DURATION,
                    ease: 'power2.out',
                    overwrite: 'auto',
                })
            })
            this.listen(slide, 'mouseleave', () => {
                if (index === this.activeIndex) return
                gsap.to(content, {
                    backgroundColor: IDLE_BACKGROUND,
                    borderColor: IDLE_BORDER,
                    duration: HOVER_DURATION,
                    ease: 'power2.out',
                    overwrite: 'auto',
                })
            })
        }))
    }

    //State

    buildLoop() {
        let copyCards = () => this.slides.map((slide, index) => {
            let copy = slide.cloneNode(true)
            copy.removeAttribute('id')
            copy.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'))
            copy.setAttribute('aria-hidden', 'true')
            copy.querySelectorAll('a, button, [tabindex]').forEach((element) => { element.tabIndex = -1 })
            this.cardsByIndex[index].push(copy)
            this.loopCopies.push(copy)
            return copy
        })
        this.leadingCards = copyCards()
        this.leadingCards.forEach((card) => { card.style.visibility = 'hidden' })
        this.cardsLine.prepend(...this.leadingCards)
        for (let copyIndex = 0; copyIndex < TRAILING_COPIES; copyIndex++) this.cardsLine.append(...copyCards())
        this.measureTrack()
    }

    measureTrack() {
        if (!this.leadingCards?.length) return
        this.loopWidth = this.slides[0].offsetLeft - this.leadingCards[0].offsetLeft
        this.slideStep = this.loopWidth / this.totalSlides
        this.renderTrack()
    }

    renderTrack() {
        if (!this.hasWrappedTrack && this.trackPosition.index >= this.totalSlides - 1) {
            this.hasWrappedTrack = true
            this.leadingCards.forEach((card) => card.style.removeProperty('visibility'))
        }
        let wrappedIndex = gsap.utils.wrap(-1, this.totalSlides - 1, this.trackPosition.index)
        gsap.set(this.cardsLine, { x: -this.loopWidth - wrappedIndex * this.slideStep })
    }

    select(index) {
        let currentPosition = this.trackPosition.index
        let nearestCycle = Math.round((currentPosition - index) / this.totalSlides)
        let position = index + nearestCycle * this.totalSlides
        this.snapTo(!this.hasWrappedTrack && position < 0 ? index : position)
    }

    snapTo(position) {
        this.trackTween?.kill()
        this.trackTween = gsap.to(this.trackPosition, {
            index: position,
            duration: TRACK_DURATION,
            ease: 'power2.out',
            onUpdate: () => this.renderTrack(),
        })
        let index = gsap.utils.wrap(0, this.totalSlides, position)
        if (index !== this.activeIndex) this.update(index)
    }

    update(index) {
        this.activeIndex = index

        if (this.fractionText) this.fractionText.textContent = `${index + 1} / ${this.totalSlides}`

        this.dots.forEach((dot, dotIndex) => {
            let fullDot = dot.querySelector('.cases_slider-dot-full')
            if (fullDot) {
                gsap.to(fullDot, {
                    opacity: dotIndex === index ? 1 : 0,
                    duration: DOT_DURATION,
                    ease: 'power2.inOut',
                })
            }
        })

        this.backgroundImages.forEach((background, backgroundIndex) => {
            gsap.to(background, {
                opacity: backgroundIndex === index ? 1 : 0,
                duration: BACKGROUND_DURATION,
                ease: 'power2.inOut',
            })
        })

        //Active card sits transparent on the dark bg, idle cards are white plates
        this.cardsByIndex.forEach((cards, slideIndex) => cards.forEach((slide) => {
            let content = slide.querySelector('.case_card-content')
            let logo = slide.querySelector('.case_client-logo')
            let isActive = slideIndex === index
            slide.classList.toggle(ACTIVE_CARD_CLASS, isActive)
            if (!content) return

            gsap.to(content, {
                backgroundColor: isActive ? 'transparent' : IDLE_BACKGROUND,
                color: isActive ? '#ffffff' : '#000000',
                borderColor: IDLE_BORDER,
                duration: CONTENT_DURATION,
                overwrite: 'auto',
            })
            if (logo) {
                gsap.to(logo, {
                    filter: isActive ? 'brightness(0) invert(1)' : 'brightness(0) invert(0)',
                    duration: CONTENT_DURATION,
                    overwrite: 'auto',
                })
            }
        }))

        this.swapTagText(index)
    }

    //Before the intro has played the text is just set, parked hidden for the intro to bring in.
    //After: out, swap, in. A newer swap cuts an older one off — the newest text always wins
    async swapTagText(index) {
        if (!this.tagReveal) return

        let base = this.slides[index]?.querySelector('.case_tag-text-base')
        let newText = (base?.textContent || '').trim()
        if (!newText || newText === this.tagTargetText) return
        this.tagTargetText = newText

        if (!this.intro?.hasPlayed) {
            this.tagReveal.setText(newText)
            return
        }

        let swapId = ++this.tagSwapId
        await this.tagReveal.playOut()
        if (swapId !== this.tagSwapId || !this.tagReveal) return
        this.tagReveal.setText(newText)
        this.tagReveal.playIn()
    }

    //Cleanup — the eye's own timers live outside this module's tracking

    destroy() {
        this.trackTween?.kill()
        this.loopCopies?.forEach((copy) => copy.remove())
        if (this.leadingCards?.length) gsap.set(this.cardsLine, { clearProps: 'transform' })
        this.cursorPopTween?.kill()
        this.cursorPopTween = null
        this.eyeIdle?.destroy()
        this.eyeIdle = null
        this.intro?.destroy()
        this.intro = null
        this.tagReveal?.destroy()
        this.tagReveal = null
        super.destroy()
    }
}
