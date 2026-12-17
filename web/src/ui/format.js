export function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
}

export function formatDate(dateString) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    const date = new Date(dateString);
    return isNaN(date) ? 'Unknown date' : date.toLocaleDateString('en-US', options);
}

// Social-style age of a post: "now", "45m", "3h", "2d", then the date ("Nov 3")
export function timeAgo(timestamp, now = Date.now()) {
    if (!timestamp) return '';
    const minutes = Math.max(0, Math.floor((now - timestamp) / 60000));
    if (minutes < 1) return 'now';
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d`;
    return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
