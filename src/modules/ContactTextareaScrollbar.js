import { Module } from '../core/Module'

export const CONTACT_TEXTAREA_SELECTOR = '.contacts-form-wrap textarea:is(.contacts-form-input-field.area, #field)'
const MINIMUM_THUMB_HEIGHT = 16
const LINE_SNAP_DELAY = 150
const VISIBLE_TEXTAREA_ROWS = 3

export class ContactTextareaScrollbar extends Module {

    setup() {
        this.scrollbars = []
        let observer = this.observe(new ResizeObserver(() => {
            this.scrollbars.forEach((scrollbar) => this.measure(scrollbar))
        }))

        for (let textarea of document.querySelectorAll(CONTACT_TEXTAREA_SELECTOR)) {
            let wrapper = document.createElement('div')
            let track = document.createElement('div')
            let thumb = document.createElement('div')
            let preview = document.createElement('div')
            wrapper.className = 'contact-textarea-scrollbar'
            track.className = 'contact-textarea-scrollbar__track'
            thumb.className = 'contact-textarea-scrollbar__thumb'
            preview.className = 'contact-textarea-scrollbar__preview'
            preview.setAttribute('aria-hidden', 'true')
            track.setAttribute('aria-hidden', 'true')
            track.hidden = true
            track.append(thumb)
            textarea.before(wrapper)
            wrapper.append(textarea, preview, track)

            let originalRows = textarea.getAttribute('rows')
            textarea.rows = VISIBLE_TEXTAREA_ROWS
            let scrollbar = { textarea, wrapper, track, thumb, preview, originalRows }
            this.scrollbars.push(scrollbar)
            observer.observe(textarea)
            this.listen(textarea, 'input', () => {
                this.update(scrollbar)
                this.queueSnap(scrollbar)
            })
            this.listen(textarea, 'keydown', () => this.cancelSnap(scrollbar))
            this.listen(textarea, 'pointerdown', () => this.cancelSnap(scrollbar))
            this.listen(textarea, 'focus', () => this.update(scrollbar))
            this.listen(textarea, 'blur', () => {
                this.cancelSnap(scrollbar)
                textarea.scrollTop = 0
                this.update(scrollbar)
            })
            for (let eventName of ['wheel', 'touchmove']) {
                this.listen(textarea, eventName, () => this.queueSnap(scrollbar), { passive: true })
            }
            this.listen(textarea, 'scroll', () => {
                this.update(scrollbar)
                if (scrollbar.snapTimer !== undefined) this.queueSnap(scrollbar)
            }, { passive: true })
            if (textarea.form) this.listen(textarea.form, 'reset', () => this.frame(() => this.update(scrollbar)))
            this.listen(track, 'pointerdown', (event) => this.startDrag(scrollbar, event))
            this.listen(track, 'pointermove', (event) => this.drag(scrollbar, event))
            this.listen(track, 'lostpointercapture', () => this.queueSnap(scrollbar))
            this.measure(scrollbar)
        }
        document.fonts?.ready.then(() => this.scrollbars.forEach((scrollbar) => this.update(scrollbar)))
    }

    measure(scrollbar) {
        let { textarea, preview } = scrollbar
        let style = getComputedStyle(textarea)
        let blockSpacing = [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth]
            .reduce((sum, value) => sum + (parseFloat(value) || 0), 0)
        scrollbar.lineHeight = parseFloat(style.lineHeight)
            || (textarea.getBoundingClientRect().height - blockSpacing) / VISIBLE_TEXTAREA_ROWS
        for (let property of ['font', 'letter-spacing', 'line-height', 'text-align', 'text-indent', 'text-transform', 'word-break', 'overflow-wrap', 'color']) {
            preview.style.setProperty(property, style.getPropertyValue(property))
        }
        preview.style.top = `${textarea.offsetTop + textarea.clientTop + parseFloat(style.paddingTop)}px`
        preview.style.left = `${textarea.offsetLeft + textarea.clientLeft + parseFloat(style.paddingLeft)}px`
        preview.style.width = `${textarea.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)}px`
        preview.style.setProperty('--contact-textarea-preview-rows', VISIBLE_TEXTAREA_ROWS)
        this.update(scrollbar)
    }

    queueSnap(scrollbar) {
        this.cancelSnap(scrollbar)
        if (scrollbar.track.hidden || !(scrollbar.lineHeight > 0)) return
        scrollbar.snapTimer = setTimeout(() => {
            scrollbar.snapTimer = undefined
            let { textarea, lineHeight } = scrollbar
            textarea.scrollTop = Math.round(textarea.scrollTop / lineHeight) * lineHeight
        }, LINE_SNAP_DELAY)
    }

    cancelSnap(scrollbar) {
        clearTimeout(scrollbar.snapTimer)
        scrollbar.snapTimer = undefined
    }

    update(scrollbar) {
        let { textarea, wrapper, track, thumb, preview } = scrollbar
        let height = textarea.clientHeight
        let scrollRange = textarea.scrollHeight - height
        track.hidden = height === 0 || scrollRange <= 0
        let showPreview = !track.hidden && textarea.value.length > 0
            && textarea.scrollTop === 0 && document.activeElement !== textarea
        if (showPreview && preview.textContent !== textarea.value) preview.textContent = textarea.value
        wrapper.classList.toggle('has-overflow-preview', showPreview)
        if (track.hidden) return

        let thumbHeight = Math.min(height, Math.max(MINIMUM_THUMB_HEIGHT, height * height / textarea.scrollHeight))
        let thumbTravel = height - thumbHeight
        scrollbar.thumbTravel = thumbTravel
        scrollbar.scrollRange = scrollRange
        track.style.top = `${textarea.offsetTop + textarea.clientTop}px`
        track.style.height = `${height}px`
        thumb.style.height = `${thumbHeight}px`
        thumb.style.transform = `translateY(${thumbTravel * textarea.scrollTop / scrollRange}px)`
    }

    startDrag(scrollbar, event) {
        if (event.button !== 0) return
        this.cancelSnap(scrollbar)
        event.preventDefault()
        let thumbBounds = scrollbar.thumb.getBoundingClientRect()
        scrollbar.grabOffset = event.target === scrollbar.thumb
            ? event.clientY - thumbBounds.top
            : thumbBounds.height / 2
        scrollbar.track.setPointerCapture(event.pointerId)
        this.drag(scrollbar, event)
    }

    drag(scrollbar, event) {
        let { textarea, track, thumbTravel, scrollRange, grabOffset } = scrollbar
        if (!track.hasPointerCapture(event.pointerId) || !thumbTravel) return
        let position = event.clientY - track.getBoundingClientRect().top - grabOffset
        textarea.scrollTop = position / thumbTravel * scrollRange
    }

    destroy() {
        super.destroy()
        this.scrollbars?.forEach((scrollbar) => {
            this.cancelSnap(scrollbar)
            if (scrollbar.originalRows === null) scrollbar.textarea.removeAttribute('rows')
            else scrollbar.textarea.setAttribute('rows', scrollbar.originalRows)
            scrollbar.wrapper.replaceWith(scrollbar.textarea)
        })
        this.scrollbars = []
    }
}
