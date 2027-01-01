package shop.bare.unseen

import lib.Outside

// As a service of gRPC: what a tool generates into its own package is not read.
class Locations : Outside() {
    fun find(request: LocationRequest) = helloReply("x")

    fun other() = this.helloReply("x")
}
