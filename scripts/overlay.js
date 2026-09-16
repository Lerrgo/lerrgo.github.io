const overlay = document.getElementById('overlay');

if (overlay) {
    const overlayImg = document.getElementById('overlay-img');

    document.addEventListener('click', (e) => {
        const img = e.target.closest('img.clickable');
        if (!img) return;
        overlayImg.src = img.src;
        overlay.classList.add('active');
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.classList.remove('active');
            overlayImg.src = "";
        }
    });
}
