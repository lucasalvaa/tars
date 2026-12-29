function escapeRegExp(character) {
    return character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeLiteral(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function trimHtmlFormatting(text) {
    const leadingWhitespace = text.match(/^\s*/)[0].length;
    if (text[leadingWhitespace] === "<") {
        text = text.slice(leadingWhitespace);
    }

    const trailingWhitespace = text.match(/\s*$/)[0].length;
    const lastContentCharacter = text[text.length - trailingWhitespace - 1];
    if (lastContentCharacter === ">") {
        text = text.slice(0, text.length - trailingWhitespace);
    }
    return text;
}

function isHtmlTagStart(text, index) {
    if (text[index] !== "<") {
        return false;
    }

    let nameStart = index + 1;
    if (text[nameStart] === "/") {
        nameStart++;
    }
    if (!/[A-Za-z]/.test(text[nameStart] || "")) {
        return false;
    }

    let nameEnd = nameStart + 1;
    while (/[\w:-]/.test(text[nameEnd] || "")) {
        nameEnd++;
    }
    return /[\s/>]/.test(text[nameEnd] || "");
}

function buildLoosePattern(matchText) {
    const looksLikeHtml = /<\/?[A-Za-z][^>]*>/.test(matchText);
    const text = looksLikeHtml
        ? trimHtmlFormatting(matchText)
        : matchText.trim();
    if (!text) return "";

    let pattern = "";
    let inHtmlTag = false;

    for (let index = 0; index < text.length; index++) {
        const character = text[index];

        if (text.startsWith("<!--", index)) {
            const end = text.indexOf("-->", index + 4);
            const commentEnd = end === -1 ? text.length : end + 3;
            pattern += escapeLiteral(text.slice(index, commentEnd));
            index = commentEnd - 1;
            continue;
        }

        if (text.startsWith("/*", index)) {
            const end = text.indexOf("*/", index + 2);
            const commentEnd = end === -1 ? text.length : end + 2;
            pattern += escapeLiteral(text.slice(index, commentEnd));
            index = commentEnd - 1;
            continue;
        }

        if (text.startsWith("//", index)) {
            const end = text.indexOf("\n", index + 2);
            const commentEnd = end === -1 ? text.length : end;
            pattern += escapeLiteral(text.slice(index, commentEnd));
            index = commentEnd - 1;
            continue;
        }

        if (character === "'" || character === '"' || character === "`") {
            const quote = character;
            pattern += escapeRegExp(character);

            while (++index < text.length) {
                const quotedCharacter = text[index];
                pattern += escapeRegExp(quotedCharacter);

                if (quotedCharacter === "\\") {
                    if (++index < text.length) {
                        pattern += escapeRegExp(text[index]);
                    }
                } else if (quotedCharacter === quote) {
                    break;
                }
            }
            continue;
        }

        if (/\s/.test(character)) {
            let end = index + 1;
            while (end < text.length && /\s/.test(text[end])) {
                end++;
            }

            const previousCharacter = text[index - 1];
            const betweenHtmlTags = looksLikeHtml &&
                !inHtmlTag &&
                previousCharacter === ">" &&
                isHtmlTagStart(text, end);

            if (betweenHtmlTags) {
                pattern += "\\s*";
            } else if (looksLikeHtml && !inHtmlTag) {
                pattern += escapeLiteral(text.slice(index, end));
            } else {
                pattern += "\\s+";
            }
            index = end - 1;
            continue;
        }

        if (looksLikeHtml && character === "<" && isHtmlTagStart(text, index)) {
            inHtmlTag = true;
        }

        pattern += escapeRegExp(character);
        if (looksLikeHtml && character === ">" && inHtmlTag) {
            inHtmlTag = false;
            if (isHtmlTagStart(text, index + 1)) {
                pattern += "\\s*";
            }
        }
    }

    return pattern;
}

/**
 * Finds snippet matches while allowing formatting whitespace to differ.
 * Whitespace inside quoted strings and comments remains literal.
 * @param {string} documentText
 * @param {string} matchText
 * @param {{start?: number, end?: number}} range
 * @returns {{start: number, end: number}[]}
 */
function findLooseMatches(documentText, matchText, range = {}) {
    if (typeof documentText !== "string" || typeof matchText !== "string") {
        return [];
    }

    const start = Number.isInteger(range.start)
        ? Math.max(0, range.start)
        : 0;
    const end = Number.isInteger(range.end)
        ? Math.min(documentText.length, range.end)
        : documentText.length;
    const pattern = buildLoosePattern(matchText);

    if (start >= end || !pattern) {
        return [];
    }

    const regex = new RegExp(pattern, "g");
    const matches = [];
    const searchText = documentText.slice(start, end);
    let match;

    while ((match = regex.exec(searchText)) !== null) {
        matches.push({
            start: start + match.index,
            end: start + match.index + match[0].length
        });

        if (!match[0].length) {
            regex.lastIndex++;
        }
    }

    return matches;
}

module.exports = { findLooseMatches };
