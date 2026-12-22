function createRequestRepository(db) {
    function insert(request) {
        if (request == null) {
            throw new TypeError("Missing request.");
        }

        const { model_id, in_tokens, out_tokens } = request;

        if (in_tokens == null || out_tokens == null || model_id == null) {
            throw new TypeError("One or more parameters are missing.");
        }

        if (typeof in_tokens !== "number" || typeof out_tokens !== "number" || typeof model_id !== "number") {
            throw new TypeError("One or more of the parameters provided are of the wrong type.");
        }

        if (!Number.isInteger(in_tokens) || in_tokens <= 0 || !Number.isInteger(out_tokens) || out_tokens <= 0) {
            throw new RangeError("Input and Output tokens must be a positive integer.");
        }

        const stmt = db.prepare(`
            INSERT INTO Requests (model_id, in_tokens, out_tokens, type)
            VALUES (?, ?, ?, ?)
        `);

        try {
            stmt.bind([model_id, in_tokens, out_tokens]);
            stmt.step();

            const result = db.exec("SELECT last_insert_rowid() AS id");
            return result[0].values[0][0];
        } finally {
            stmt.free();
        }
    }

    function findAll(start, end) {

    }

    return {
        insert,
        findAll
    };
}

module.exports.createRequestRepository = createRequestRepository;