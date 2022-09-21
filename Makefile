#VERSION := $(shell date +%Y%m%d.2)
#DATETIME := $(shell date +%Y%m%d-%H-%M)
#END:=$(shell echo "\033[0m")

# colors
BLUE:=$(shell echo "\033[0;36m")
GREEN:=$(shell echo "\033[0;32m")
YELLOW:=$(shell echo "\033[0;33m")
RED:=$(shell echo "\033[0;31m")

SERVICE = "echo-search"

.DEFAULT_GOAL := help
GUNICORN_WORKERS=4


define color
	@echo "$($1)$2$(END)"
endef

.PHONY: logger
logger: ## Logger
	$(call color,GREEN,Building account service...)
	@yarn workspace logger build

.PHONY: ldap-mock
ldap-mock: ## Ldap-mock service
	$(call color,GREEN,Building Ldap-mock service...)
	@make logger
	@yarn workspace ldap-mock build

.PHONY: account
account: ## Account service
	$(call color,GREEN,Building account service...)
	@make logger
	@make ldap-mock
	@yarn workspace account build


.PHONY:
help: ## Shows help (default)
	@echo "$(YELLOW)*** ECHO ***$(END)"
	@echo
	@echo "make options:"
	@grep -E '^[ a-zA-Z_-]+:.*?## .*$$' Makefile | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-30s\033[0m %s\n", $$1, $$2}'
