export class Feed {
    constructor({author, description, image, link, title, url, articles, categories, limit, images = true, embeddable = false}) {
        this.author = author;
        this.description = description;
        this.image = image;
        this.link = link;
        this.title = title;
        this.url = url;
        // Optional: keep only these categories / at most this many items (for mixed feeds)
        this.categories = categories;
        this.limit = limit;
        // false when the blog blocks its images on other sites, so cards use the logo instead
        this.images = images;
        // true when the blog lets its posts open in an iframe (no X-Frame-Options or
        // frame-ancestors blocking it), so the site shows them in ArticleViewer instead of a new tab
        this.embeddable = embeddable;
        this.articles = articles || [];
    }
}