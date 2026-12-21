package classifier

import "testing"

func TestStripTrackerNamePrefix(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name  string
		input string
		want  string
	}{
		{
			name:  "UIndex prefix",
			input: "www.UIndex.org - Movie.2024",
			want:  "Movie.2024",
		},
		{
			name:  "Torrenting prefix",
			input: "www.Torrenting.com - Movie.2024",
			want:  "Movie.2024",
		},
		{
			name:  "mixed case prefix",
			input: "WwW.tOrReNtInG.cOm - Movie.2024",
			want:  "Movie.2024",
		},
		{
			name:  "extra whitespace around prefix and separator",
			input: " \twww.UIndex.org   -\t  Movie.2024",
			want:  "Movie.2024",
		},
		{
			name:  "prefix only",
			input: "www.UIndex.org -",
			want:  "www.UIndex.org -",
		},
		{
			name:  "prefix followed only by whitespace",
			input: "www.UIndex.org   - \t ",
			want:  "www.UIndex.org   - \t ",
		},
		{
			name:  "different tracker",
			input: "www.Example.org - Movie.2024",
			want:  "www.Example.org - Movie.2024",
		},
		{
			name:  "ordinary name",
			input: "Movie.2024",
			want:  "Movie.2024",
		},
		{
			name:  "UTF-8 release name",
			input: "www.UIndex.org - Sōsō no Frieren S01E01",
			want:  "Sōsō no Frieren S01E01",
		},
		{
			name:  "UTF-8 name without prefix",
			input: "Sōsō no Frieren S01E01",
			want:  "Sōsō no Frieren S01E01",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if got := stripTrackerNamePrefix(tt.input); got != tt.want {
				t.Errorf("stripTrackerNamePrefix(%q) = %q, want %q", tt.input, got, tt.want)
			}
		})
	}
}
