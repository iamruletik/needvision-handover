import { Module } from '../core/Module'
import { gsap } from '../core/gsap'
import { ContactsHeadline } from './contacts/ContactsHeadline'
import { DividerReveal } from './contacts/DividerReveal'
import { FadeMoveReveal } from './contacts/FadeMoveReveal'
import { ContactFormCenter } from '../modules/ContactFormCenter'

//Contacts page — mounted only when the Barba namespace is "contacts"
//Always exactly one screen (100vh, nothing scrolls) — every child plays on reveal()
//with waitForScroll: false. Everything starts together at reveal — no part waits for another;
//only the staggers inside a group remain.

const FORM_DURATION = 1.8
const FORM_OFFSET_Y = 100
const COLUMN_STAGGER = 0.15
const HEADER_SELECTOR = '.header-container'
const TOP_COLUMN_SELECTOR = '.content-top-column-1'
const CENTER_COLUMN_SELECTOR = '.content-center-column'
const SECOND_COLUMN_SELECTOR = '.content-top-column-2'

export class ContactsPage extends Module {

    setup() {
        this.children = [
            new ContactsHeadline(),
            //One continuous draw — no stops waiting on the column
            new DividerReveal({ pauseScale: 1, stepTimes: [] }),
            new FadeMoveReveal('.contacts-form-wrap', { //card + its .contacts-form-part image
                waitForScroll: false,
                offsetY: FORM_OFFSET_Y,
                duration: FORM_DURATION,
            }),
            //Column children, except .content-column-left is swapped for its own two children —
            //querySelectorAll returns them in DOM order, so the stagger reads top to bottom
            new FadeMoveReveal(
                '.content-top-column-2 > :not(.content-column-left), ' +
                '.content-top-column-2 > .content-column-left > *', {
                waitForScroll: false,
                offsetY: 0,
                duration: 0.5,
                stagger: COLUMN_STAGGER,
                ease: 'power2.out',
            }),
            new FadeMoveReveal('.content-bottom-column-1 > *', {
                waitForScroll: false,
                offsetY: 'viewportBottom',
                duration: 1.4,
                stagger: 0.15,
                ease: 'expo.out',
            }),
            new FadeMoveReveal('.content-bottom-button-group a', {
                waitForScroll: false,
                offsetY: 'viewportBottom',
                duration: 1.4,
                stagger: 0.15,
                ease: 'expo.out',
            }),
        ].map((child) => child.mount())

        let container = document.querySelector('[data-barba-namespace="contacts"]')
        this.setupColumnLayout(container)
        let formWrapper = container?.querySelector('.contacts-form-wrap')
        if (formWrapper && !this.centerColumn?.contains(formWrapper) && !formWrapper.closest('.footer_form-overlay')) {
            this.formCenter = new ContactFormCenter(formWrapper).mount()
        }
    }

    setupColumnLayout(container) {
        let header = document.querySelector(HEADER_SELECTOR)
        let topColumn = container?.querySelector(TOP_COLUMN_SELECTOR)
        let centerColumn = container?.querySelector(CENTER_COLUMN_SELECTOR)
        let secondColumn = container?.querySelector(SECOND_COLUMN_SELECTOR)
        if (!header || !topColumn || !centerColumn || !secondColumn) return

        this.centerColumn = centerColumn
        this.secondColumn = secondColumn

        let position = () => this.positionColumns(header, topColumn, centerColumn, secondColumn)
        let observer = this.observe(new ResizeObserver(position))
        for (let element of [header, topColumn, centerColumn, secondColumn]) observer.observe(element)
        this.listen(window, 'resize', position)
        position()
    }

    positionColumns(header, topColumn, centerColumn, secondColumn) {
        if (![header, topColumn, centerColumn, secondColumn].every((element) => element.getClientRects().length)) return

        let headerBottom = header.getBoundingClientRect().bottom
        let topColumnStart = topColumn.getBoundingClientRect().top
        let centerBounds = centerColumn.getBoundingClientRect()
        let secondBounds = secondColumn.getBoundingClientRect()
        let targetCenter = (headerBottom + topColumnStart) / 2
        let targetBottom = targetCenter + centerBounds.height / 2

        gsap.set(centerColumn, { y: Number(gsap.getProperty(centerColumn, 'y')) + targetBottom - centerBounds.bottom })
        gsap.set(secondColumn, {
            x: Number(gsap.getProperty(secondColumn, 'x')) + centerBounds.left + centerBounds.width / 2
                - secondBounds.left - secondBounds.width / 2,
            y: Number(gsap.getProperty(secondColumn, 'y')) + targetBottom - secondBounds.top,
        })
    }

    //Called by main.js once the preloader / eye transition has finished
    reveal() {
        this.children?.forEach((child) => child.reveal?.())
    }

    destroy() {
        if (this.centerColumn && this.secondColumn) {
            gsap.set([this.centerColumn, this.secondColumn], { clearProps: 'transform' })
        }
        this.formCenter?.destroy()
        this.children?.forEach((child) => child.destroy())
        this.children = []
        super.destroy()
    }
}
