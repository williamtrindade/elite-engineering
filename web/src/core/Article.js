export class Article {
    constructor({categories, excerpt, image, link, pubDate, title, companyId, companyName, timestamp, embeddable = false}) {
        this.categories = categories;
        this.excerpt = excerpt;
        this.image = image || '';
        this.link = link;
        this.pubDate = pubDate;
        this.title = title;
        this.timestamp = timestamp || 0;
        this.companyId = companyId;
        this.companyName = companyName;
        // Opens inside the site (Feed.embeddable)
        this.embeddable = embeddable;
    }

    get isNew() {
        if (!this.timestamp) return false;

        const fortyEighthInMs = 48 * 60 * 60 * 1000;
        const now = new Date().getTime();

        return (now - this.timestamp) < fortyEighthInMs;
    }
}
