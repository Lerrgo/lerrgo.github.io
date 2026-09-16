export async function loadData(path) {
    const response = await fetch(path);
    return response.json();
}
