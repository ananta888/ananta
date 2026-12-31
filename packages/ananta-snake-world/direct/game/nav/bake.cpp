// Build tool only. Recast rasterizes the signed-off walkable surface and
// Detour solves each start/goal pair. Partial corridors are build failures.
#include "Recast.h"
#include "DetourNavMeshBuilder.h"
#include "DetourNavMeshQuery.h"
#include <iostream>
#include <vector>
#include <stdexcept>

static void check(bool ok, const char* message) {
    if (!ok) throw std::runtime_error(message);
}

static void buildMesh(dtNavMesh& nav) {
    constexpr float cs = .25f, ch = .1f;
    const float lower[] = {-44, -3, -39}, upper[] = {44, 9, 41};
    int width, height;
    rcCalcGridSize(lower, upper, cs, &width, &height);
    rcContext ctx;
    rcHeightfield grid;
    check(rcCreateHeightfield(&ctx,grid,width,height,lower,upper,cs,ch),"grid");
    // Height samples come from the same world data as the renderer and solver.
    std::vector<float> positions((width+1)*(height+1)*3);
    std::vector<int> triangles;
    for(int z=0;z<=height;++z) for(int x=0;x<=width;++x) {
        const int i=z*(width+1)+x, a=i-width-2;
        float* v=&positions[i*3];
        v[0]=lower[0]+x*cs;
        v[2]=lower[2]+z*cs;
        check(bool(std::cin>>v[1]), "height sample");
        if(x && z && v[1]>-3 && positions[3*a+1]>-3 && positions[3*(a+1)+1]>-3 && positions[3*(i-1)+1]>-3)
            triangles.insert(triangles.end(),{a,i-1,i,a,i,a+1});
    }
    const int n=triangles.size()/3;
    std::vector<unsigned char> flags(n);
    rcMarkWalkableTriangles(&ctx,45,positions.data(),positions.size()/3,triangles.data(),n,flags.data());
    check(rcRasterizeTriangles(&ctx,positions.data(),positions.size()/3,triangles.data(),flags.data(),n,grid,4),"raster");
    rcCompactHeightfield compact;
    check(rcBuildCompactHeightfield(&ctx,12,4,grid,compact),"compact");
    check(rcErodeWalkableArea(&ctx,3,compact),"clearance");
    check(rcBuildDistanceField(&ctx,compact) && rcBuildRegions(&ctx,compact,0,12,50),"regions");
    rcContourSet contours;
    check(rcBuildContours(&ctx,compact,.6f,28,contours),"contour");
    rcPolyMesh mesh;
    check(rcBuildPolyMesh(&ctx,contours,6,mesh),"poly mesh");
    for(int i=0;i<mesh.npolys;i++) mesh.flags[i]=1;
    dtNavMeshCreateParams p{};
    p.verts=mesh.verts; p.vertCount=mesh.nverts;
    p.polys=mesh.polys; p.polyAreas=mesh.areas; p.polyFlags=mesh.flags;
    p.polyCount=mesh.npolys; p.nvp=mesh.nvp;
    rcVcopy(p.bmin,mesh.bmin); rcVcopy(p.bmax,mesh.bmax);
    p.cs=cs; p.ch=ch; p.walkableHeight=1.2f; p.walkableRadius=.75f; p.walkableClimb=.4f;
    p.buildBvTree=true;
    unsigned char* bytes=nullptr; int size=0;
    check(dtCreateNavMeshData(&p,&bytes,&size),"detour data");
    check(dtStatusSucceed(nav.init(bytes,size,DT_TILE_FREE_DATA)), "nav init");
    std::cout << n << " " << mesh.npolys << "\n";
}

static void path(dtNavMeshQuery& query, float* start, float* end) {
    dtQueryFilter filter;
    const float extents[]={1,1,1};
    dtPolyRef first=0, last=0;
    float a[3], b[3];
    check(dtStatusSucceed(query.findNearestPoly(start,extents,&filter,&first,a)) && first,"start");
    check(dtStatusSucceed(query.findNearestPoly(end,extents,&filter,&last,b)) && last,"end");
    constexpr int limit=512;
    dtPolyRef corridor[limit];
    int count=0, corners=0;
    check(dtStatusSucceed(query.findPath(first,last,a,b,&filter,corridor,&count,limit)) &&
          count>0 && corridor[count-1]==last, "unreachable");
    float points[limit*3];
    check(query.findStraightPath(a,b,corridor,count,points,nullptr,nullptr,&corners,limit)==DT_SUCCESS && corners>1,"corners");
    std::cout << count;
    for(int i=0;i<corners;++i) std::cout << " " << points[i*3] << " " << points[i*3+2];
    std::cout << "\n";
}

int main() try {
    dtNavMesh nav;
    buildMesh(nav);
    dtNavMeshQuery query;
    check(dtStatusSucceed(query.init(&nav,8192)),"query");
    float a[3],b[3];
    while(std::cin>>a[0]>>a[1]>>a[2]>>b[0]>>b[1]>>b[2]) path(query,a,b);
    return 0;
} catch(const std::exception& e) {
    std::cerr << "Recast bake failed at " << e.what() << "\n";
    return 1;
}
