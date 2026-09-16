export function holoImageHTML(src, extraImgClass = '') {
    return `
        <div class="holo">
            <div class="holo__rotator">
                <img src="${src}" alt="" class="clickable ${extraImgClass}">
                <div class="holo__shine"></div>
                <div class="holo__sparkle"></div>
                <div class="holo__glare"></div>
            </div>
        </div>`;
}
