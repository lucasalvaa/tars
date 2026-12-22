// TODO: spostare
const supportedProviders = [
    "openai",
    "ollama",
    "google",
    "anthropic"
]

function createModelRepository(db) {

    function insert(model) {
        const { name, provider } = model;

        if (name == null || provider == null) {
            throw new TypeError("Missing model or provider name.")
        }

        if (typeof name !== "string") {
            throw new TypeError("Model name must be a string.");
        }

        if (typeof provider !== "string" || supportedProviders.indexOf(provider) === -1) {
            throw new RangeError("This provider is not supported.");
        }

        if (name.trim() === "" || provider.trim() === "") {
            throw new RangeError("Model name or provider cannot be empty.");
        }

        const stmt = db.prepare(`
            INSERT INTO Models (name, provider)
            VALUES (?, ?)
        `);

        try {
            stmt.bind([name, provider]);
            stmt.step();

            return db.exec("SELECT last_insert_rowid() AS id")[0]
                .values[0][0];
        } catch (error) {
            if (error.message && error.message.includes("UNIQUE constraint failed")) {
                throw new Error("This model already exists.");
            }
            throw error;
        } finally {
            stmt.free();
        }
    }

    function findById(id) {
        if (id == null) {
            throw new TypeError("Missing ID.");
        }

        if (typeof id !== "number") {
            throw new TypeError("ID must be a number.");
        }

        if (!Number.isInteger(id) || id <= 0) {
            throw new RangeError("ID must be an integer greater than 0.");
        }

        const stmt = db.prepare(`
            SELECT id, name, provider
            FROM Models
            WHERE id = ?
        `);

        try {
            stmt.bind([id]);

            if (!stmt.step()) {
                return null;
            }

            return stmt.getAsObject();
        } finally {
            stmt.free();
        }
    }

    function findByProviderAndName(model) {
        const { name, provider } = model;

        if (name == null || provider == null) {
            throw new TypeError("Missing model or provider name.")
        }

        if (typeof name !== "string") {
            throw new TypeError("Model name must be a string.");
        }

        if (typeof provider !== "string" || supportedProviders.indexOf(provider) === -1) {
            throw new RangeError("This provider is not supported.");
        }

        if (name.trim() === "" || provider.trim() === "") {
            throw new RangeError("Model name or provider cannot be empty.");
        }

        const stmt = db.prepare(`
            SELECT id
            FROM Models
            WHERE provider = ? and name = ?
        `);

        try {
            stmt.bind([provider, name]);

            if (!stmt.step()) {
                return null;
            }

            return stmt.get()[0];
        } finally {
            stmt.free();
        }
    }

    return {
        insert,
        findById,
        findByProviderAndName
    };
}

module.exports.createModelRepository = createModelRepository;