// Package config defines the application core configuration structure and access methods.
package config

// Config 定义应用的核心配置结构
type Config struct {
	Server struct {
		Address    string `json:"address"`
		ServerRoot string `json:"serverRoot"`
	} `json:"server"`
	JWT struct {
		Secret string `json:"secret"`
	} `json:"jwt"`
}
