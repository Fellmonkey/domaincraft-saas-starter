# Thin wrapper over scripts/generate.sh — see README.md for the combo model.
BACKEND  ?= csharp
FRONTEND ?= react
OUTPUT_ROOT ?= out

.PHONY: generate demo validate clean

generate:
	BACKEND=$(BACKEND) FRONTEND=$(FRONTEND) OUTPUT_ROOT=$(OUTPUT_ROOT) sh ./scripts/generate.sh $(BACKEND) $(FRONTEND)

demo: generate
	@if [ "$(BACKEND)" = "csharp" ]; then docker compose -f $(OUTPUT_ROOT)/backend/docker-compose.yml -f $(OUTPUT_ROOT)/backend/docker-compose.override.yml up -d --build; else docker compose -f $(OUTPUT_ROOT)/backend/docker-compose.yml up -d --build; fi
	@echo "Backend up. Frontend library is in $(OUTPUT_ROOT)/frontend (hand Vite app: hand/frontend/react)."

validate:
	$(or $(DOMAINCRAFT),domaincraft) validate --domain domain.yaml

clean:
	rm -rf $(OUTPUT_ROOT)
