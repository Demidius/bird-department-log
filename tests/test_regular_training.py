import pathlib, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
subprocess.run(['node', 'tests/test_regular_training.js'], cwd=root, check=True)
