default:
    @rake -AT

# Run any rake task (including namespaced tasks like `check:api`)
rake *args:
    rake {{args}}

serve *args:
    rake serve {{args}}

serve-all *args:
    rake serve-all {{args}}

build *args:
    rake build {{args}}

clean *args:
    rake clean {{args}}

release *args:
    rake release {{args}}

ci *args:
    rake ci {{args}}

api *args:
    rake api {{args}}

publish *args:
    rake publish {{args}}

list *args:
    rake list {{args}}
