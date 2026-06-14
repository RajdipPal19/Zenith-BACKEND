const validate = (schema) => (req, res, next) => {
  try {
    schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    next();
  } catch (error) {
    const issues = error.issues || error.errors || [];
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: issues.map((err) => ({
        field: Array.isArray(err.path) ? err.path.join(".") : "",
        message: err.message,
      })),
    });
  }
};

module.exports = validate;
