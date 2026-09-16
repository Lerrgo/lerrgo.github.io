const hamburguerMenu = document.querySelector('.hamburguer_menu');
const offScreenMenu = document.querySelector('.off_screen_menu');

hamburguerMenu.addEventListener('click', () => {
    hamburguerMenu.classList.toggle('active');
    offScreenMenu.classList.toggle('active');
});
