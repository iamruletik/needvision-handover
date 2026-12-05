import { Module } from '../core/Module'

//Hero "scroll to explore" arrow drops through its mask forever — falls out the bottom,
//its clone enters from the top. JS only builds the track (svg + clone above it);
//the loop itself is a CSS keyframe in main.css (.arrow-scroll-track).

const MASK_SELECTOR = '.arrow-scroll-icon-mask'
const TRACK_CLASS = 'arrow-scroll-track'
const CLONE_CLASS = 'arrow-scroll-clone'
const CASES_ICON_SELECTOR = '.cases-sidebar_scroll-tip img.cases-sidebar_scroll-icon'
const CASES_ICON_COLOR = '#8F8E84'

export class ScrollArrow extends Module {

    setup() {
        this.tracks = []
        this.casesIcons = [...document.querySelectorAll(CASES_ICON_SELECTOR)].map((image) => this.replaceCasesIcon(image))

        document.querySelectorAll(MASK_SELECTOR).forEach((mask) => {
            let svg = mask.querySelector('svg')
            if (!svg || mask.querySelector(`.${TRACK_CLASS}`)) return

            let track = document.createElement('div')
            track.className = TRACK_CLASS

            let clone = svg.cloneNode(true)
            clone.classList.add(CLONE_CLASS)
            clone.removeAttribute('id')
            clone.setAttribute('aria-hidden', 'true')

            mask.insertBefore(track, svg)
            track.append(svg, clone)
            this.tracks.push({ mask, track, svg, clone })
        })
    }

    replaceCasesIcon(image) {
        let icon = document.createElement('span')
        icon.className = `${image.className} scroll-to-icon`
        icon.style.borderColor = CASES_ICON_COLOR
        icon.style.color = CASES_ICON_COLOR
        icon.style.display = 'grid'
        icon.style.placeItems = 'center'
        icon.style.flexShrink = '0'
        icon.setAttribute('aria-hidden', 'true')
        icon.innerHTML = `<span class="arrow-scroll-icon-mask"><svg width="100%" height="100%" viewBox="0 0 6 6" fill="currentColor" aria-hidden="true">
            <path d="M0 3.49h1.38L3.39 5.4h-.78l2.01-1.91H6L3.32 6h-.64zM2.48 0h1.04v5.57H2.48z"/>
        </svg></span>`
        image.replaceWith(icon)
        return { image, icon }
    }

    //Cleanup — put the original svg back, drop the track

    destroy() {
        this.tracks?.forEach(({ mask, track, svg, clone }) => {
            clone.remove()
            mask.insertBefore(svg, track)
            track.remove()
        })
        this.tracks = []
        this.casesIcons?.forEach(({ image, icon }) => icon.replaceWith(image))
        this.casesIcons = []
        super.destroy()
    }
}
