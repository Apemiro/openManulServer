


import h3
import geopandas as gpd
import pandas as pd
from shapely.geometry import Polygon, box
from pyproj import CRS, Transformer
from tqdm import tqdm

# ================= 配置 =================
LAND_SHP = r"F:\.apiglio_data\gis_data\om_h3\lands.shp"
# 你的海陆矢量数据路径 (WGS84)
OUT_CSV_PREFIX = r"F:\.apiglio_data\gis_data\om_h3\h3_land_ratio_"
# 输出 CSV 前缀
MAX_RES = 4
# 最大分辨率 (0-5)
# ========================================

def get_local_laea(lat, lng):
    """以 (lat, lng) 为中心生成局部 Lambert 方位等积投影 (LAEA)"""
    return CRS.from_proj4(
        f"+proj=laea +lat_0={lat} +lon_0={lng} +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"
    )

def main():
    print("Loading land data...")
    land_gdf = gpd.read_file(LAND_SHP)
    # 确保是 WGS84 经纬度
    if land_gdf.crs is None:
        land_gdf.set_crs("EPSG:4326", inplace=True)
    elif land_gdf.crs != "EPSG:4326":
        land_gdf = land_gdf.to_crs("EPSG:4326")

    # 合并所有陆地几何为一个多部件几何（用于快速相交）
    land_union = land_gdf.unary_union
    # 建立空间索引加速查询
    land_sindex = land_gdf.sindex

    all_results = []

    for res in range(MAX_RES + 1):
        print(f"\n--- Processing L{res} ---")
        # 生成该层级所有 H3 索引
        res0 = h3.get_res0_cells()
        cells = []
        for c in res0:
            if res == 0:
                cells.append(c)
            else:
                cells.extend(h3.cell_to_children(c, res))

        print(f"Total cells: {len(cells)}")

        for cell in tqdm(cells, desc=f"L{res}"):
            try:
                # 1. 获取格网中心
                lat_c, lng_c = h3.cell_to_latlng(cell)

                # 2. 获取格网边界 (v4: [[lat, lng], ...])
                boundary = h3.cell_to_boundary(cell)
                # 转成 (lng, lat) 的 shapely Polygon，先用 WGS84 构造用于粗筛
                wgs84_ring = [(lng, lat) for lat, lng in boundary]
                wgs84_poly = Polygon(wgs84_ring)

                # 3. 快速粗筛：用 WGS84 bbox 找相交的陆地要素
                candidate_idx = list(land_sindex.intersection(wgs84_poly.bounds))
                if not candidate_idx:
                    # 完全在海洋中
                    all_results.append({"h3_index": cell, "resolution": res, "land_ratio": 0.0})
                    continue

                # 4. 建立局部等积投影
                local_crs = get_local_laea(lat_c, lng_c)
                transformer = Transformer.from_crs("EPSG:4326", local_crs, always_xy=True)

                # 将格网转换到局部投影
                local_ring = [transformer.transform(lng, lat) for lng, lat in wgs84_ring]
                # 闭合
                if local_ring[0] != local_ring[-1]:
                    local_ring.append(local_ring[0])
                cell_poly = Polygon(local_ring)
                if not cell_poly.is_valid:
                    cell_poly = cell_poly.buffer(0)

                cell_area = cell_poly.area
                if cell_area <= 0:
                    all_results.append({"h3_index": cell, "resolution": res, "land_ratio": 0.0})
                    continue

                # 5. 将候选陆地要素投影到局部投影并求交
                candidate_land = land_gdf.iloc[candidate_idx].to_crs(local_crs)
                land_geoms = candidate_land.geometry.values

                land_area = 0.0
                for geom in land_geoms:
                    try:
                        inter = geom.intersection(cell_poly)
                        if not inter.is_empty:
                            land_area += inter.area
                    except Exception:
                        pass

                ratio = min(land_area / cell_area, 1.0)
                all_results.append({"h3_index": cell, "resolution": res, "land_ratio": round(ratio, 6)})

            except Exception as e:
                print(f"Error at {cell}: {e}")
                all_results.append({"h3_index": cell, "resolution": res, "land_ratio": -1.0})

        # 每层保存一次 CSV（也可以最后统一保存）
        df = pd.DataFrame(all_results)
        df_layer = df[df["resolution"] == res]
        out_path = f"{OUT_CSV_PREFIX}{res}.csv"
        df_layer.to_csv(out_path, index=False)
        print(f"Saved {out_path} ({len(df_layer)} rows)")

    print("\nAll done.")

if __name__ == "__main__":
    main()