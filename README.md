## Option 1: Using Makefile

```
make dev
```

## Option 2: Direct command

```
ENVIRONMENT=development DATABASE_URL=sqlite://matchme.db go run backend/main.go
```

## Option 3: Using .env file

```
cp .env.development .env
go run backend/main.go
```
