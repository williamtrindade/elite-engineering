export class Theme {
    /**
     * Tint the UI with a company color via the --accent CSS variable. More colors (several blogs
     * picked) go in --accent-2 to --accent-4, which the page glow mixes with the first.
     * Passing no color restores the default palette defined in style.css.
     */
    static apply(color, target = document.documentElement, moreColors = []) {
        const set = (name, value) => value ? target.style.setProperty(name, value) : target.style.removeProperty(name);
        set('--accent', color);
        for (let i = 0; i < 3; i++) set(`--accent-${i + 2}`, moreColors[i]);
    }
}
