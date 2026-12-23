# Entry fields (no browser): every name the code uses is in docs/fields.md, one name has one meaning and one list of modules.
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tools'))
import fields
p = fields.problems()
if p: print('\n'.join(p)); sys.exit(1)
print('OK', len(fields.register()), 'fields')
