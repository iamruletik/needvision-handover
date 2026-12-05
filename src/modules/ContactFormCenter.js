import { gsap } from '../core/gsap'
import { Module } from '../core/Module'

const HEADER_SELECTOR = '.header-container'
const FOOTER_TEXT_SELECTOR = '.footer_huge-text-wrap'
const FOOTER_ROW_SELECTOR = '.footer_top-row'
const FORM_SELECTOR = '.contacts-form'
const CENTER_TOLERANCE = 0.05

export class ContactFormCenter extends Module {

    constructor(wrapper, footerText = document.querySelector(FOOTER_TEXT_SELECTOR)) {
        super()
        this.wrapper = wrapper
        this.card = wrapper?.querySelector(FORM_SELECTOR)
        this.header = document.querySelector(HEADER_SELECTOR)
        this.footerText = footerText
        let footer = footerText?.closest('.footer-component-element, .footer')
        this.footerRow = (footer ?? document).querySelector(FOOTER_ROW_SELECTOR)
    }

    setup() {
        if (!this.card || !this.header || !this.footerText) return

        this.originalOffset = Number(gsap.getProperty(this.wrapper, 'yPercent'))
        this.appliedOffset = 0
        if (this.footerRow) this.originalRowOffset = gsap.getProperty(this.footerRow, 'y', 'px')
        this.center()
        this.listen(window, 'resize', () => this.center())
    }

    center() {
        let wrapperHeight = this.wrapper.getBoundingClientRect().height
        if (!wrapperHeight || !this.header.getClientRects().length || !this.footerText.getClientRects().length) return

        let headerBottom = this.header.getBoundingClientRect().bottom
        let footerTop = this.footerText.getBoundingClientRect().top
        if (footerTop <= headerBottom) return

        let cardBounds = this.card.getBoundingClientRect()
        let animationOffset = parseFloat(gsap.getProperty(this.wrapper, 'y', 'px'))
        let cardCenter = (cardBounds.top + cardBounds.bottom) / 2 - animationOffset
        let targetCenter = (headerBottom + footerTop) / 2
        let correction = targetCenter - cardCenter
        if (Math.abs(correction) >= CENTER_TOLERANCE) {
            this.appliedOffset += correction / wrapperHeight * 100
            gsap.set(this.wrapper, { yPercent: this.originalOffset + this.appliedOffset })
        }

        this.alignFooterRow(targetCenter - cardBounds.height / 2)
    }

    alignFooterRow(formTop) {
        if (!this.footerRow?.getClientRects().length) return

        let correction = formTop - this.footerRow.getBoundingClientRect().top
        if (Math.abs(correction) < CENTER_TOLERANCE) return

        let rowOffset = parseFloat(gsap.getProperty(this.footerRow, 'y', 'px'))
        gsap.set(this.footerRow, { y: rowOffset + correction })
    }

    destroy() {
        super.destroy()
        if (this.originalOffset !== undefined) gsap.set(this.wrapper, { yPercent: this.originalOffset })
        if (this.originalRowOffset !== undefined) gsap.set(this.footerRow, { y: this.originalRowOffset })
    }
}
