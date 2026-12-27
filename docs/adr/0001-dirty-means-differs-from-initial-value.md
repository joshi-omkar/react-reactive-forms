# Dirty means "differs from the initial value"

A field is dirty when its current value differs from its initial value, so changing a value back makes the field clean again. Both of Angular's form libraries, whose ideas this library borrows, instead keep a field dirty once the user has changed it. We chose the comparison because it answers "are there unsaved changes?" directly, and because it applies the same rule to every field, including objects and arrays.

## Consequences

- Dirty is derived, so there is no way to mark a field dirty or pristine by hand. Resetting to a value is how a form is made clean after saving.
- Arrays, plain objects and dates are compared by content. Everything else, such as files, is compared by identity.
