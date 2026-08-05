// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

// ServerUsers is the golang structure for table server_users.
type ServerUsers struct {
	ServerId   uint `json:"serverId"   orm:"server_id"   description:""`
	CustomerId uint `json:"customerId" orm:"customer_id" description:""`
}
