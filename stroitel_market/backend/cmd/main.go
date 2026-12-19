package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Product struct {
	ID       int     `json:"id"`
	Name     string  `json:"name"`
	Category string  `json:"category"`
	Price    float64 `json:"price"`
	Unit     string  `json:"unit"`
	Stock    int     `json:"stock"`
	Phone    string  `json:"phone"`
}

type Listing struct {
	ID          int      `json:"id"`
	Type        string   `json:"type"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	Category    string   `json:"category"`
	City        string   `json:"city"`
	Budget      *float64 `json:"budget"`
	Phone       string   `json:"phone"`
}

type Contact struct {
	Phone string `json:"phone"`
}

func main() {
	ctx := context.Background()
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL is required")
	}

	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		log.Fatal(err)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	})
	mux.HandleFunc("/api/products", products(pool))
	mux.HandleFunc("/api/products/", productContact(pool))
	mux.HandleFunc("/api/listings", listings(pool))
	mux.HandleFunc("/api/listings/", listingContact(pool))

	log.Println("API listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", cors(mux)))
}

func products(db *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet:
			rows, err := db.Query(r.Context(), `
				SELECT id, name, category, price, unit, stock, phone
				FROM products ORDER BY id DESC`)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			defer rows.Close()

			out := make([]Product, 0)
			for rows.Next() {
				var p Product
				if err := rows.Scan(&p.ID, &p.Name, &p.Category, &p.Price, &p.Unit, &p.Stock, &p.Phone); err != nil {
					http.Error(w, err.Error(), http.StatusInternalServerError)
					return
				}
				out = append(out, p)
			}
			writeJSON(w, http.StatusOK, out)

		case http.MethodPost:
			var p Product
			if err := json.NewDecoder(r.Body).Decode(&p); err != nil {
				http.Error(w, "invalid JSON", http.StatusBadRequest)
				return
			}
			if strings.TrimSpace(p.Name) == "" || strings.TrimSpace(p.Category) == "" || strings.TrimSpace(p.Phone) == "" || p.Price < 0 {
				http.Error(w, "name, category, phone and non-negative price are required", http.StatusBadRequest)
				return
			}

			err := db.QueryRow(r.Context(), `
				INSERT INTO products(name, category, price, unit, stock, phone)
				VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
				p.Name, p.Category, p.Price, p.Unit, p.Stock, p.Phone).Scan(&p.ID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, http.StatusCreated, p)

		default:
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func listings(db *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet:
			rows, err := db.Query(r.Context(), `
				SELECT id, type, title, description, category, city, budget, phone
				FROM listings ORDER BY id DESC`)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			defer rows.Close()

			out := make([]Listing, 0)
			for rows.Next() {
				var l Listing
				if err := rows.Scan(&l.ID, &l.Type, &l.Title, &l.Description, &l.Category, &l.City, &l.Budget, &l.Phone); err != nil {
					http.Error(w, err.Error(), http.StatusInternalServerError)
					return
				}
				out = append(out, l)
			}
			writeJSON(w, http.StatusOK, out)

		case http.MethodPost:
			var l Listing
			if err := json.NewDecoder(r.Body).Decode(&l); err != nil {
				http.Error(w, "invalid JSON", http.StatusBadRequest)
				return
			}
			if l.Type != "order" && l.Type != "vacancy" {
				http.Error(w, "type must be order or vacancy", http.StatusBadRequest)
				return
			}
			if strings.TrimSpace(l.Title) == "" || strings.TrimSpace(l.Description) == "" || strings.TrimSpace(l.Phone) == "" {
				http.Error(w, "title, description and phone are required", http.StatusBadRequest)
				return
			}

			err := db.QueryRow(r.Context(), `
				INSERT INTO listings(type,title,description,category,city,budget,phone)
				VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
				l.Type, l.Title, l.Description, l.Category, l.City, l.Budget, l.Phone).Scan(&l.ID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, http.StatusCreated, l)

		default:
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func productContact(db *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		id, err := resourceID(r.URL.Path, "/api/products/")
		if err != nil {
			http.Error(w, "invalid product id", http.StatusBadRequest)
			return
		}
		var c Contact
		err = db.QueryRow(r.Context(), `SELECT phone FROM products WHERE id=$1`, id).Scan(&c.Phone)
		if err != nil {
			http.Error(w, "product not found", http.StatusNotFound)
			return
		}
		writeJSON(w, http.StatusOK, c)
	}
}

func listingContact(db *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		id, err := resourceID(r.URL.Path, "/api/listings/")
		if err != nil {
			http.Error(w, "invalid listing id", http.StatusBadRequest)
			return
		}
		var c Contact
		err = db.QueryRow(r.Context(), `SELECT phone FROM listings WHERE id=$1`, id).Scan(&c.Phone)
		if err != nil {
			http.Error(w, "listing not found", http.StatusNotFound)
			return
		}
		writeJSON(w, http.StatusOK, c)
	}
}

func resourceID(path, prefix string) (int, error) {
	value := strings.TrimPrefix(path, prefix)
	value = strings.Trim(value, "/")
	// Contact endpoints look like /api/products/{id}/contact.
	// Keep only the ID segment instead of trying to parse "1/contact".
	if i := strings.IndexByte(value, '/'); i >= 0 {
		value = value[:i]
	}
	if value == "" {
		return 0, strconv.ErrSyntax
	}
	return strconv.Atoi(value)
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		w.Header().Set("Access-Control-Allow-Methods", "GET,POST,OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
