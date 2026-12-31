export function holoImageHTML(src, extraImgClass = '', imgAttributes = '') {
    return `
        <div class="holo">
            <div class="holo__rotator">
                <img src="${src}" alt="" class="clickable ${extraImgClass}"${imgAttributes}>
                <div class="holo__shine"></div>
                <div class="holo__sparkle"></div>
                <div class="holo__glare"></div>
            </div>
        </div>`;
}
