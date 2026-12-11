package handler

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"stylometry/stylometry_internal/stylometry_app/stylometry_auth"
	"stylometry/stylometry_internal/stylometry_app/stylometry_serializer"
)

var feedSessionPattern = regexp.MustCompile(`^[a-f0-9-]{36}$`)

// APIGetFeedBatch returns a stable, session-scoped collection of up to 100 cards.
// Each following batch is generated only when requested by the client.
func (h *SampleHandler) APIGetFeedBatch(c *gin.Context) {
	session := c.Query("session")
	batch, err := strconv.Atoi(c.DefaultQuery("batch", "0"))
	if !feedSessionPattern.MatchString(session) || err != nil || batch < 0 || batch > 1000000 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "некорректная сессия или номер набора"})
		return
	}
	if h.FeedRedis == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Redis недоступен"})
		return
	}
	key := fmt.Sprintf("feed:v1:%d:%s:%d", auth.UserID(c), session, batch)
	ctx, cancel := context.WithTimeout(c.Request.Context(), 15*time.Second)
	defer cancel()
	data, err := h.FeedRedis.Get(ctx, key).Bytes()
	if err == redis.Nil {
		samples, dbErr := h.Repository.RandomFeedSamples()
		if dbErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка базы данных"})
			return
		}
		cards := serializer.SampleListResponse(samples, auth.UserID(c))
		data, err = json.Marshal(cards)
		if err == nil {
			// A second simultaneous request wins or reads the first writer's batch.
			created, setErr := h.FeedRedis.SetNX(ctx, key, data, 24*time.Hour).Result()
			if setErr != nil {
				err = setErr
			} else if !created {
				data, err = h.FeedRedis.Get(ctx, key).Bytes()
			}
		}
	}
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "не удалось получить ленту из Redis"})
		return
	}
	var cards []serializer.SampleResponseDTO
	if json.Unmarshal(data, &cards) != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "повреждённый набор ленты"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"session": session, "batch": batch, "count": len(cards), "items": cards})
}
