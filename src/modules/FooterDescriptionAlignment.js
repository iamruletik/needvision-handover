import { Module } from '../core/Module'

const DESCRIPTION_SELECTOR = '.footer_desc-group'
const MENU_LINK_ID = 'header-menu-link'

export class FooterDescriptionAlignment extends Module {

    constructor(preloaderRevealed) {
        super()
        this.preloaderRevealed = preloaderRevealed
        this.description = document.querySelector(DESCRIPTION_SELECTOR)
        this.menuLink = document.getElementById(MENU_LINK_ID)
    }

    setup() {
        if (!this.description?.getClientRects().length || !this.menuLink?.getClientRects().length) return

        this.originalPadding = this.description.style.getPropertyValue('padding-right')
        this.originalPriority = this.description.style.getPropertyPriority('padding-right')
        let menuLeft = this.menuLink.getBoundingClientRect().left
        this.preloaderRevealed.then(() => {
            this.frame(() => {
                if (!this.description.isConnected || !this.description.getClientRects().length) return
                let bounds = this.description.getBoundingClientRect()
                let correction = bounds.left - menuLeft
                let currentPadding = parseFloat(getComputedStyle(this.description).paddingRight)
                let targetPadding = Math.max(0, currentPadding + correction)
                this.description.style.setProperty('padding-right', `${targetPadding}px`)
            })
        })

    }

    destroy() {
        super.destroy()
        if (this.originalPadding !== undefined) {
            this.description.style.setProperty('padding-right', this.originalPadding, this.originalPriority)
        }
    }
}
