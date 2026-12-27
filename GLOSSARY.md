# Reactive Formify

A form library that models a form as plain data plus rules, independent of any UI framework, with bindings for React.

## Language

### Structure

**Form**:
A set of data together with the rules it must satisfy.
_Avoid_: Control tree, form group, store

**Field**:
Any position in a form's data, including nested objects and arrays. The whole of the data is itself a field, the root field.
_Avoid_: Control, input, node

**Child field**:
A field directly inside an object or array field.
_Avoid_: Subfield, nested control

**Row**:
One item in an array field. A row keeps its identity, and so its state, when other rows are added, removed or moved.
_Avoid_: Item, entry, element

**Rule**:
A requirement attached to a field. A rule may depend on the values of other fields.
_Avoid_: Validator, schema, constraint

### State

**Initial value**:
The value a field is compared against and returns to on reset. Resetting to a given value makes that value the new initial value.
_Avoid_: Default value, baseline

**Dirty**:
Having a value that differs from the initial value. A field changed back to its initial value is not dirty.
_Avoid_: Changed, modified

**Touched**:
Visited by the user, or included in a submission. An object or array field is touched when any of its child fields is.
_Avoid_: Visited, blurred

**Error**:
A failure reported by a rule, identified by its kind. It belongs to the field the rule is attached to, never to that field's parent.
_Avoid_: Message, issue

**Valid**:
Satisfying all of its own rules, with every child field also valid.
_Avoid_: Correct, error-free

**Invalid**:
Failing one of its own rules, or having an invalid child field. A field known to be invalid is never pending.
_Avoid_: Wrong, failed

**Pending**:
Having no known failure while a rule is still being checked on the field or one of its child fields.
_Avoid_: Loading, validating

### Actions

**Reset**:
Returning a field and everything inside it to its initial value, untouched.
_Avoid_: Clear

**Submission**:
An attempt to hand over a form's value: every field becomes touched, all rules are checked, and the form is either accepted or rejected.
_Avoid_: Save, send
